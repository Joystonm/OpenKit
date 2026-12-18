import { defineTools } from '../../define'
import type { ToolMeta } from '@/types/tool'

/**
 * Wave-two file tools.
 *
 * Every tool in this group runs entirely in the browser: files are read with
 * the File API, processed locally and handed back for download. Nothing is
 * ever uploaded.
 */
export const w2FilesTools: ToolMeta[] = defineTools([
  {
    id: 'files-zip-creator',
    name: 'ZIP Creator',
    slug: 'files-zip-creator',
    description:
      'Build a real ZIP archive from several files you pick and download it — compression runs in your browser.',
    categoryId: 'files',
    icon: 'FileArchive',
    keywords: ['zip', 'archive', 'compress', 'bundle', 'pack files'],
    tags: ['files', 'archive'],
    aliases: ['zip these files up', 'make a zip archive', 'compress files into a zip'],
    featured: false,
    popular: true,
    load: () => import('./zip-creator'),
  },
  {
    id: 'files-zip-extractor',
    name: 'ZIP Extractor',
    slug: 'files-zip-extractor',
    description:
      'Open a ZIP archive, browse every entry in a folder tree and extract the files you select.',
    categoryId: 'files',
    icon: 'Archive',
    keywords: ['unzip', 'extract', 'archive', 'folder tree', 'entries'],
    tags: ['files', 'archive'],
    aliases: ['unzip this archive', 'extract files from a zip', 'what is inside this zip'],
    featured: false,
    popular: false,
    load: () => import('./zip-extractor'),
  },
  {
    id: 'files-mime-type-lookup',
    name: 'MIME Type Lookup',
    slug: 'files-mime-type-lookup',
    description:
      'Search an offline table of file extensions to find the MIME type and a plain-English description.',
    categoryId: 'files',
    icon: 'FileType',
    keywords: ['mime', 'content type', 'extension', 'media type', 'lookup'],
    tags: ['files', 'reference'],
    aliases: ['what type of file is this', 'mime type for an extension', 'lookup a content type'],
    featured: false,
    popular: true,
    load: () => import('./mime-lookup'),
  },
  {
    id: 'files-file-name-glob-matcher',
    name: 'File Name Glob Matcher',
    slug: 'files-file-name-glob-matcher',
    description:
      'Test file names against a glob pattern with *, ?, ** and character classes to see which ones match.',
    categoryId: 'files',
    icon: 'Regex',
    keywords: ['glob', 'wildcard', 'pattern', 'filename', 'match'],
    tags: ['files', 'names'],
    aliases: ['does this filename match', 'match files against a wildcard', 'test a glob pattern'],
    featured: false,
    popular: false,
    load: () => import('./glob-matcher'),
  },
  {
    id: 'files-directory-tree-builder',
    name: 'Directory Tree Builder',
    slug: 'files-directory-tree-builder',
    description:
      'Turn a list of paths into an indented directory tree with file counts and a depth summary.',
    categoryId: 'files',
    icon: 'FolderOpen',
    keywords: ['directory', 'tree', 'folder structure', 'paths', 'hierarchy'],
    tags: ['files', 'structure'],
    aliases: ['show this as a folder tree', 'build a directory tree', 'turn paths into a tree'],
    featured: false,
    popular: false,
    load: () => import('./directory-tree'),
  },
  {
    id: 'files-duplicate-filename-finder',
    name: 'Duplicate Filename Finder',
    slug: 'files-duplicate-filename-finder',
    description:
      'Find repeated file names and near-duplicates such as "report (1).pdf" or "report copy.pdf".',
    categoryId: 'files',
    icon: 'Copy',
    keywords: ['duplicate', 'duplicate files', 'repeated names', 'near duplicate', 'clash'],
    tags: ['files', 'names'],
    aliases: ['find duplicate filenames', 'which files are duplicates', 'spot repeated file names'],
    featured: false,
    popular: false,
    load: () => import('./duplicate-finder'),
  },
  {
    id: 'files-file-age-calculator',
    name: 'File Age Calculator',
    slug: 'files-file-age-calculator',
    description:
      'Work out how old a file is from its last-modified date, in days, months and years.',
    categoryId: 'files',
    icon: 'CalendarClock',
    keywords: ['file age', 'last modified', 'timestamp', 'date', 'how old'],
    tags: ['files', 'dates'],
    aliases: ['how old is this file', 'when was this file last modified', 'file age from a date'],
    featured: false,
    popular: false,
    load: () => import('./file-age'),
  },
  {
    id: 'files-storage-planner',
    name: 'Storage Planner',
    slug: 'files-storage-planner',
    description:
      'Plan how a set of files fits across several drives or quotas and see the free space left on each.',
    categoryId: 'files',
    icon: 'Database',
    keywords: ['storage', 'capacity', 'drive', 'quota', 'disk space'],
    tags: ['files', 'planning'],
    aliases: ['will these files fit on my drives', 'plan storage across disks', 'how much space is left'],
    featured: false,
    popular: false,
    load: () => import('./storage-planner'),
  },
  {
    id: 'files-compression-estimator',
    name: 'Compression Estimator',
    slug: 'files-compression-estimator',
    description:
      'Estimate the compressed size of a file from its type using a documented per-format ratio table.',
    categoryId: 'files',
    icon: 'Gauge',
    keywords: ['compression', 'estimate', 'ratio', 'zip size', 'shrink'],
    tags: ['files', 'compression'],
    aliases: ['how much will this compress', 'estimate the zip size', 'will compressing help'],
    featured: false,
    popular: false,
    load: () => import('./compression-estimator'),
  },
  {
    id: 'files-file-header-inspector',
    name: 'File Header Inspector',
    slug: 'files-file-header-inspector',
    description:
      'Inspect the first bytes of a file, identify its format from magic numbers and read a hex dump.',
    categoryId: 'files',
    icon: 'Binary',
    keywords: ['header', 'magic number', 'hex dump', 'signature', 'binary'],
    tags: ['files', 'binary'],
    aliases: ['what type of file is this', 'inspect the file header', 'show me the hex bytes'],
    featured: false,
    popular: false,
    load: () => import('./file-header'),
  },
])
