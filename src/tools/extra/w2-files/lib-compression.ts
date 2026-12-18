/**
 * Compression estimator.
 *
 * Estimates how well a file compresses using a documented table of
 * expected-size ratios per format family. The ratios are deliberately
 * conservative, drawn from the way general-purpose compressors (gzip, zstd,
 * zip) behave on each family of data.
 */

/** A documented compression expectation for one family of formats. */
export interface CompressionProfile {
  /** Stable key used by the UI and the tests. */
  id: string
  /** Human label for the family. */
  label: string
  /** Extensions that belong to this family. */
  extensions: string[]
  /**
   * Expected size of the compressed output as a fraction of the original.
   * `0.25` means the archive is expected to be a quarter of the original.
   */
  ratio: number
  /** Whether the format benefits from generic compression at all. */
  compressible: boolean
  /** Short explanation shown in the UI. */
  note: string
}

/**
 * The ratio table.
 *
 * Sources of truth for the reasoning behind each number:
 *  - Text-like data holds a lot of redundancy, so deflate usually reaches
 *    20–35 % of the original for English prose and source code.
 *  - Office documents and images are already compressed internally, so
 *    wrapping them in another compressor gains only a few per cent.
 *  - Media codecs (JPEG, MP3, MP4) are entropy-coded; recompressing them
 *    gains essentially nothing.
 */
export const COMPRESSION_PROFILES: CompressionProfile[] = [
  {
    id: 'text',
    label: 'Plain text',
    extensions: ['txt', 'log', 'ini', 'cfg', 'conf'],
    ratio: 0.35,
    compressible: true,
    note: 'Repetitive prose compresses well with any general-purpose algorithm.',
  },
  {
    id: 'source',
    label: 'Source code',
    extensions: ['js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'py', 'rb', 'go', 'rs', 'java', 'c', 'h', 'cpp', 'hpp', 'cs', 'php', 'swift', 'kt', 'scala', 'sh', 'sql', 'css', 'vue', 'svelte'],
    ratio: 0.22,
    compressible: true,
    note: 'Source code is highly repetitive, so it compresses better than prose.',
  },
  {
    id: 'markup',
    label: 'Markup and structured data',
    extensions: ['html', 'htm', 'xml', 'svg', 'json', 'jsonl', 'ndjson', 'yaml', 'yml', 'toml'],
    ratio: 0.2,
    compressible: true,
    note: 'Markup repeats tags and indentation, so it compresses very well.',
  },
  {
    id: 'tabular',
    label: 'Tabular data',
    extensions: ['csv', 'tsv'],
    ratio: 0.18,
    compressible: true,
    note: 'Columns repeat; rows of the same shape are almost free to store.',
  },
  {
    id: 'pdf',
    label: 'PDF document',
    extensions: ['pdf'],
    ratio: 0.85,
    compressible: true,
    note: 'PDFs often hold compressed page streams already, so gains are modest.',
  },
  {
    id: 'office',
    label: 'Office document',
    extensions: ['docx', 'xlsx', 'pptx', 'odt', 'ods', 'epub'],
    ratio: 0.92,
    compressible: false,
    note: 'Already a ZIP container — outer compression adds only a few per cent.',
  },
  {
    id: 'raster-image',
    label: 'Raster image',
    extensions: ['png', 'bmp', 'tif', 'tiff', 'gif', 'webp'],
    ratio: 0.96,
    compressible: false,
    note: 'Pixel data is already compressed; expect almost no gain.',
  },
  {
    id: 'photo',
    label: 'Photographic image',
    extensions: ['jpg', 'jpeg', 'heic', 'heif', 'avif'],
    ratio: 0.99,
    compressible: false,
    note: 'A lossy codec already removed the redundancy compression looks for.',
  },
  {
    id: 'vector',
    label: 'Vector artwork',
    extensions: ['ai', 'eps', 'dwg', 'dxf'],
    ratio: 0.85,
    compressible: true,
    note: 'Vector data is mostly text and geometry, so it compresses reasonably.',
  },
  {
    id: 'audio',
    label: 'Audio',
    extensions: ['mp3', 'wav', 'flac', 'aac', 'm4a', 'ogg', 'opus', 'wma', 'aiff', 'aif'],
    ratio: 0.97,
    compressible: false,
    note: 'Encoded audio carries no redundancy left for a generic compressor.',
  },
  {
    id: 'video',
    label: 'Video',
    extensions: ['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'flv', 'm4v', 'mpg', 'mpeg'],
    ratio: 0.99,
    compressible: false,
    note: 'Encoded video is already at its entropy limit.',
  },
  {
    id: 'archive',
    label: 'Archive',
    extensions: ['zip', 'rar', '7z', 'gz', 'tgz', 'bz2', 'xz', 'zst', 'tar', 'cab'],
    ratio: 0.99,
    compressible: false,
    note: 'Already compressed — packing it again mostly wastes time.',
  },
  {
    id: 'executable',
    label: 'Executable or binary',
    extensions: ['exe', 'dll', 'so', 'dylib', 'bin', 'o', 'obj', 'class', 'jar', 'wasm'],
    ratio: 0.9,
    compressible: true,
    note: 'Compiled code still has padding and repeated tables, so it packs a little.',
  },
  {
    id: 'font',
    label: 'Font',
    extensions: ['ttf', 'otf', 'woff', 'woff2', 'eot'],
    ratio: 0.95,
    compressible: false,
    note: 'Glyph outlines are already tightly packed.',
  },
  {
    id: 'database',
    label: 'Database',
    extensions: ['db', 'sqlite', 'sqlite3', 'mdb', 'parquet', 'avro'],
    ratio: 0.85,
    compressible: true,
    note: 'Row-oriented tables have plenty of repeated structure.',
  },
  {
    id: 'unknown',
    label: 'Unknown or other',
    extensions: [],
    ratio: 0.75,
    compressible: true,
    note: 'No format-specific expectation; assumes average redundancy.',
  },
]

const PROFILE_BY_EXTENSION = new Map<string, CompressionProfile>()

for (const profile of COMPRESSION_PROFILES) {
  for (const ext of profile.extensions) {
    if (!PROFILE_BY_EXTENSION.has(ext)) PROFILE_BY_EXTENSION.set(ext, profile)
  }
}

/** Get the lower-cased extension of a file name (no dot). */
export function extensionOf(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? name
  const dot = base.lastIndexOf('.')
  if (dot <= 0 || dot === base.length - 1) return ''
  return base.slice(dot + 1).toLowerCase()
}

/** Look up the compression profile for a file name. */
export function profileFor(name: string): CompressionProfile {
  const ext = extensionOf(name)
  return PROFILE_BY_EXTENSION.get(ext) ?? COMPRESSION_PROFILES[COMPRESSION_PROFILES.length - 1]
}

/** Look up a compression profile by its id. */
export function profileById(id: string): CompressionProfile {
  return COMPRESSION_PROFILES.find((profile) => profile.id === id) ?? profileFor('')
}

export interface CompressionEstimate {
  /** The original size in bytes. */
  originalBytes: number
  /** The estimated compressed size in bytes. */
  estimatedBytes: number
  /** The estimated saving in bytes. */
  savedBytes: number
  /** The estimated saving as a percentage of the original. */
  savedPercent: number
  /** The profile used for the estimate. */
  profile: CompressionProfile
  /** True when the format is unlikely to shrink meaningfully. */
  willNotCompress: boolean
  /** A short warning when the format does not compress well. */
  warning: string | null
}

/**
 * Estimate the compressed size of a file.
 *
 * The estimate is deliberately simple and documented: `original × ratio`,
 * rounded to the nearest byte. It is a planning aid, not a guarantee — the
 * real result depends on the data and the compressor.
 */
export function estimateCompression(
  name: string,
  originalBytes: number,
  profile?: CompressionProfile,
): CompressionEstimate {
  const chosen = profile ?? profileFor(name)
  const size = Math.max(0, originalBytes)
  const estimatedBytes = Math.round(size * chosen.ratio)
  const savedBytes = size - estimatedBytes
  const savedPercent = size === 0 ? 0 : (savedBytes / size) * 100
  const willNotCompress = !chosen.compressible || chosen.ratio >= 0.95

  return {
    originalBytes: size,
    estimatedBytes,
    savedBytes,
    savedPercent,
    profile: chosen,
    willNotCompress,
    warning: willNotCompress
      ? `${chosen.label} is already compressed — expect little or no saving.`
      : null,
  }
}

/** A rough verdict shown next to the estimate. */
export function compressionVerdict(estimate: CompressionEstimate): string {
  if (estimate.originalBytes === 0) return 'Nothing to compress'
  if (estimate.willNotCompress) return 'Not worth compressing'
  if (estimate.savedPercent >= 60) return 'Compresses very well'
  if (estimate.savedPercent >= 30) return 'Compresses well'
  if (estimate.savedPercent >= 10) return 'Compresses a little'
  return 'Barely compresses'
}
