/**
 * Offline MIME reference table for the w2-files tool batch.
 *
 * Every row maps a file extension to its registered MIME type, a plain-English
 * description and a category. The table ships with the app — nothing is
 * fetched and no file ever leaves the browser.
 */

export interface MimeEntry {
  /** Extension without the leading dot, lower-case. */
  ext: string
  /** Registered MIME type. */
  mime: string
  /** What the format is used for. */
  description: string
  /** Grouping used by the search filter. */
  category: string
}

export const MIME_TABLE: MimeEntry[] = [
  // --- Text ---------------------------------------------------------------
  { ext: 'txt', mime: 'text/plain', description: 'Plain text document', category: 'Text' },
  { ext: 'md', mime: 'text/markdown', description: 'Markdown formatted text', category: 'Text' },
  { ext: 'rtf', mime: 'application/rtf', description: 'Rich Text Format document', category: 'Text' },
  { ext: 'log', mime: 'text/plain', description: 'Application log file', category: 'Text' },
  { ext: 'ini', mime: 'text/plain', description: 'Configuration file with key/value pairs', category: 'Text' },
  { ext: 'csv', mime: 'text/csv', description: 'Comma-separated values table', category: 'Data' },
  { ext: 'tsv', mime: 'text/tab-separated-values', description: 'Tab-separated values table', category: 'Data' },
  { ext: 'json', mime: 'application/json', description: 'JSON data structure', category: 'Data' },
  { ext: 'jsonl', mime: 'application/jsonl', description: 'Newline-delimited JSON records', category: 'Data' },
  { ext: 'xml', mime: 'application/xml', description: 'Extensible Markup Language document', category: 'Data' },
  { ext: 'yaml', mime: 'application/yaml', description: 'YAML configuration or data file', category: 'Data' },
  { ext: 'yml', mime: 'application/yaml', description: 'YAML configuration or data file', category: 'Data' },
  { ext: 'toml', mime: 'application/toml', description: "Tom's obvious minimal language config", category: 'Data' },
  { ext: 'html', mime: 'text/html', description: 'HTML web page', category: 'Web' },
  { ext: 'htm', mime: 'text/html', description: 'HTML web page', category: 'Web' },
  { ext: 'xhtml', mime: 'application/xhtml+xml', description: 'XHTML web page', category: 'Web' },
  { ext: 'css', mime: 'text/css', description: 'Cascading style sheet', category: 'Web' },
  { ext: 'js', mime: 'text/javascript', description: 'JavaScript source file', category: 'Code' },
  { ext: 'mjs', mime: 'text/javascript', description: 'ES module JavaScript source', category: 'Code' },
  { ext: 'cjs', mime: 'text/javascript', description: 'CommonJS JavaScript module', category: 'Code' },
  { ext: 'jsx', mime: 'text/jsx', description: 'JavaScript with JSX syntax', category: 'Code' },
  { ext: 'ts', mime: 'text/typescript', description: 'TypeScript source file', category: 'Code' },
  { ext: 'tsx', mime: 'text/tsx', description: 'TypeScript with JSX syntax', category: 'Code' },
  { ext: 'py', mime: 'text/x-python', description: 'Python source file', category: 'Code' },
  { ext: 'rb', mime: 'text/x-ruby', description: 'Ruby source file', category: 'Code' },
  { ext: 'go', mime: 'text/x-go', description: 'Go source file', category: 'Code' },
  { ext: 'rs', mime: 'text/x-rust', description: 'Rust source file', category: 'Code' },
  { ext: 'java', mime: 'text/x-java-source', description: 'Java source file', category: 'Code' },
  { ext: 'c', mime: 'text/x-c', description: 'C source file', category: 'Code' },
  { ext: 'h', mime: 'text/x-c', description: 'C or C++ header file', category: 'Code' },
  { ext: 'cpp', mime: 'text/x-c++', description: 'C++ source file', category: 'Code' },
  { ext: 'hpp', mime: 'text/x-c++', description: 'C++ header file', category: 'Code' },
  { ext: 'cs', mime: 'text/x-csharp', description: 'C# source file', category: 'Code' },
  { ext: 'php', mime: 'application/x-httpd-php', description: 'PHP source file', category: 'Code' },
  { ext: 'pl', mime: 'application/x-perl', description: 'Perl script', category: 'Code' },
  { ext: 'sh', mime: 'application/x-sh', description: 'Shell script', category: 'Code' },
  { ext: 'bat', mime: 'application/x-msdownload', description: 'Windows batch script', category: 'Code' },
  { ext: 'ps1', mime: 'application/x-powershell', description: 'PowerShell script', category: 'Code' },
  { ext: 'vue', mime: 'text/x-vue', description: 'Vue single-file component', category: 'Code' },
  { ext: 'svelte', mime: 'text/x-svelte', description: 'Svelte component', category: 'Code' },
  { ext: 'sql', mime: 'application/sql', description: 'SQL query script', category: 'Code' },
  { ext: 'diff', mime: 'text/x-diff', description: 'Unified diff patch', category: 'Text' },
  { ext: 'patch', mime: 'text/x-patch', description: 'Patch file', category: 'Text' },
  { ext: 'ics', mime: 'text/calendar', description: 'iCalendar event file', category: 'Data' },
  { ext: 'vcf', mime: 'text/vcard', description: 'vCard contact file', category: 'Data' },

  // --- Documents ----------------------------------------------------------
  { ext: 'pdf', mime: 'application/pdf', description: 'Portable Document Format file', category: 'Document' },
  { ext: 'doc', mime: 'application/msword', description: 'Legacy Microsoft Word document', category: 'Document' },
  {
    ext: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    description: 'Microsoft Word document (Office Open XML)',
    category: 'Document',
  },
  {
    ext: 'xls',
    mime: 'application/vnd.ms-excel',
    description: 'Legacy Microsoft Excel workbook',
    category: 'Document',
  },
  {
    ext: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    description: 'Microsoft Excel workbook (Office Open XML)',
    category: 'Document',
  },
  {
    ext: 'ppt',
    mime: 'application/vnd.ms-powerpoint',
    description: 'Legacy Microsoft PowerPoint deck',
    category: 'Document',
  },
  {
    ext: 'pptx',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    description: 'Microsoft PowerPoint deck (Office Open XML)',
    category: 'Document',
  },
  { ext: 'odt', mime: 'application/vnd.oasis.opendocument.text', description: 'OpenDocument text document', category: 'Document' },
  { ext: 'ods', mime: 'application/vnd.oasis.opendocument.spreadsheet', description: 'OpenDocument spreadsheet', category: 'Document' },
  { ext: 'epub', mime: 'application/epub+zip', description: 'Reflowable eBook', category: 'Document' },
  { ext: 'mobi', mime: 'application/x-mobipocket-ebook', description: 'Mobipocket eBook', category: 'Document' },
  { ext: 'pages', mime: 'application/vnd.apple.pages', description: 'Apple Pages document', category: 'Document' },

  // --- Images -------------------------------------------------------------
  { ext: 'png', mime: 'image/png', description: 'PNG raster image', category: 'Image' },
  { ext: 'jpg', mime: 'image/jpeg', description: 'JPEG raster image', category: 'Image' },
  { ext: 'jpeg', mime: 'image/jpeg', description: 'JPEG raster image', category: 'Image' },
  { ext: 'gif', mime: 'image/gif', description: 'GIF image, optionally animated', category: 'Image' },
  { ext: 'bmp', mime: 'image/bmp', description: 'Windows bitmap image', category: 'Image' },
  { ext: 'webp', mime: 'image/webp', description: 'WebP image', category: 'Image' },
  { ext: 'avif', mime: 'image/avif', description: 'AVIF image', category: 'Image' },
  { ext: 'heic', mime: 'image/heic', description: 'HEIF image (Apple HEIC)', category: 'Image' },
  { ext: 'heif', mime: 'image/heif', description: 'HEIF image container', category: 'Image' },
  { ext: 'tif', mime: 'image/tiff', description: 'TIFF raster image', category: 'Image' },
  { ext: 'tiff', mime: 'image/tiff', description: 'TIFF raster image', category: 'Image' },
  { ext: 'ico', mime: 'image/vnd.microsoft.icon', description: 'Windows icon file', category: 'Image' },
  { ext: 'svg', mime: 'image/svg+xml', description: 'Scalable vector graphic', category: 'Image' },
  { ext: 'psd', mime: 'image/vnd.adobe.photoshop', description: 'Adobe Photoshop document', category: 'Image' },
  { ext: 'xcf', mime: 'image/x-xcf', description: 'GIMP project image', category: 'Image' },
  { ext: 'raw', mime: 'image/x-panasonic-raw', description: 'Camera RAW image data', category: 'Image' },
  { ext: 'cr2', mime: 'image/x-canon-cr2', description: 'Canon RAW image data', category: 'Image' },
  { ext: 'nef', mime: 'image/x-nikon-nef', description: 'Nikon RAW image data', category: 'Image' },

  // --- Audio --------------------------------------------------------------
  { ext: 'mp3', mime: 'audio/mpeg', description: 'MP3 audio', category: 'Audio' },
  { ext: 'wav', mime: 'audio/wav', description: 'Uncompressed WAV audio', category: 'Audio' },
  { ext: 'flac', mime: 'audio/flac', description: 'FLAC lossless audio', category: 'Audio' },
  { ext: 'ogg', mime: 'audio/ogg', description: 'Ogg Vorbis audio', category: 'Audio' },
  { ext: 'oga', mime: 'audio/ogg', description: 'Ogg audio container', category: 'Audio' },
  { ext: 'opus', mime: 'audio/opus', description: 'Opus audio', category: 'Audio' },
  { ext: 'm4a', mime: 'audio/mp4', description: 'MPEG-4 audio (AAC in MP4 container)', category: 'Audio' },
  { ext: 'aac', mime: 'audio/aac', description: 'Advanced Audio Coding stream', category: 'Audio' },
  { ext: 'wma', mime: 'audio/x-ms-wma', description: 'Windows Media audio', category: 'Audio' },
  { ext: 'mid', mime: 'audio/midi', description: 'MIDI sequence', category: 'Audio' },
  { ext: 'midi', mime: 'audio/midi', description: 'MIDI sequence', category: 'Audio' },
  { ext: 'aif', mime: 'audio/aiff', description: 'Audio Interchange File Format audio', category: 'Audio' },
  { ext: 'amr', mime: 'audio/amr', description: 'AMR narrowband audio', category: 'Audio' },

  // --- Video --------------------------------------------------------------
  { ext: 'mp4', mime: 'video/mp4', description: 'MPEG-4 video container', category: 'Video' },
  { ext: 'm4v', mime: 'video/x-m4v', description: 'Apple iTunes video', category: 'Video' },
  { ext: 'mkv', mime: 'video/x-matroska', description: 'Matroska video container', category: 'Video' },
  { ext: 'webm', mime: 'video/webm', description: 'WebM video container', category: 'Video' },
  { ext: 'avi', mime: 'video/x-msvideo', description: 'AVI video', category: 'Video' },
  { ext: 'mov', mime: 'video/quicktime', description: 'QuickTime video', category: 'Video' },
  { ext: 'wmv', mime: 'video/x-ms-wmv', description: 'Windows Media Video', category: 'Video' },
  { ext: 'flv', mime: 'video/x-flv', description: 'Flash video', category: 'Video' },
  { ext: 'mpg', mime: 'video/mpeg', description: 'MPEG video stream', category: 'Video' },
  { ext: 'mpeg', mime: 'video/mpeg', description: 'MPEG video stream', category: 'Video' },
  { ext: '3gp', mime: 'video/3gpp', description: '3GPP mobile video', category: 'Video' },
  { ext: 'm2ts', mime: 'video/mp2t', description: 'MPEG transport stream', category: 'Video' },

  // --- Archives -----------------------------------------------------------
  { ext: 'zip', mime: 'application/zip', description: 'ZIP archive', category: 'Archive' },
  { ext: 'tar', mime: 'application/x-tar', description: 'TAR archive', category: 'Archive' },
  { ext: 'gz', mime: 'application/gzip', description: 'Gzip compressed archive', category: 'Archive' },
  { ext: 'tgz', mime: 'application/gzip', description: 'Gzipped TAR archive', category: 'Archive' },
  { ext: 'bz2', mime: 'application/x-bzip2', description: 'Bzip2 compressed archive', category: 'Archive' },
  { ext: 'xz', mime: 'application/x-xz', description: 'XZ compressed archive', category: 'Archive' },
  { ext: 'zst', mime: 'application/zstd', description: 'Zstandard compressed file', category: 'Archive' },
  { ext: '7z', mime: 'application/x-7z-compressed', description: '7-Zip archive', category: 'Archive' },
  { ext: 'rar', mime: 'application/vnd.rar', description: 'RAR archive', category: 'Archive' },
  { ext: 'lz', mime: 'application/x-lzip', description: 'Lzip compressed file', category: 'Archive' },
  { ext: 'cab', mime: 'application/vnd.ms-cab-compressed', description: 'Microsoft cabinet archive', category: 'Archive' },
  { ext: 'iso', mime: 'application/x-iso9660-image', description: 'Disc image (ISO 9660)', category: 'Archive' },

  // --- Fonts --------------------------------------------------------------
  { ext: 'ttf', mime: 'font/ttf', description: 'TrueType font', category: 'Font' },
  { ext: 'otf', mime: 'font/otf', description: 'OpenType font', category: 'Font' },
  { ext: 'woff', mime: 'font/woff', description: 'WOFF web font', category: 'Font' },
  { ext: 'woff2', mime: 'font/woff2', description: 'WOFF2 compressed web font', category: 'Font' },
  { ext: 'eot', mime: 'application/vnd.ms-fontobject', description: 'Embedded OpenType font', category: 'Font' },

  // --- Executables and packages ------------------------------------------
  { ext: 'exe', mime: 'application/vnd.microsoft.portable-executable', description: 'Windows executable', category: 'Executable' },
  { ext: 'dll', mime: 'application/vnd.microsoft.portable-executable', description: 'Windows dynamic library', category: 'Executable' },
  { ext: 'so', mime: 'application/x-sharedlib', description: 'Unix shared library', category: 'Executable' },
  { ext: 'dylib', mime: 'application/x-mach-binary', description: 'macOS dynamic library', category: 'Executable' },
  { ext: 'app', mime: 'application/x-apple-diskimage', description: 'macOS application bundle', category: 'Executable' },
  { ext: 'deb', mime: 'application/vnd.debian.binary-package', description: 'Debian package', category: 'Executable' },
  { ext: 'rpm', mime: 'application/x-rpm', description: 'Red Hat package', category: 'Executable' },
  { ext: 'apk', mime: 'application/vnd.android.package-archive', description: 'Android package', category: 'Executable' },
  { ext: 'ipa', mime: 'application/octet-stream', description: 'iOS application archive', category: 'Executable' },
  { ext: 'wasm', mime: 'application/wasm', description: 'WebAssembly module', category: 'Executable' },
  { ext: 'bin', mime: 'application/octet-stream', description: 'Raw binary blob', category: 'Executable' },
  { ext: 'class', mime: 'application/java-vm', description: 'Compiled Java class file', category: 'Executable' },
  { ext: 'msi', mime: 'application/x-msi', description: 'Windows installer package', category: 'Executable' },
  { ext: 'appimage', mime: 'application/x-iso9660-image', description: 'Linux AppImage bundle', category: 'Executable' },

  // --- Data and databases -------------------------------------------------
  { ext: 'db', mime: 'application/vnd.sqlite3', description: 'SQLite database file', category: 'Data' },
  { ext: 'sqlite', mime: 'application/vnd.sqlite3', description: 'SQLite database file', category: 'Data' },
  { ext: 'sqlite3', mime: 'application/vnd.sqlite3', description: 'SQLite 3 database file', category: 'Data' },
  { ext: 'mdb', mime: 'application/vnd.ms-access', description: 'Microsoft Access database', category: 'Data' },
  { ext: 'parquet', mime: 'application/vnd.apache.parquet', description: 'Apache Parquet columnar data', category: 'Data' },
  { ext: 'avro', mime: 'application/vnd.apache.avro', description: 'Apache Avro data file', category: 'Data' },
  { ext: 'ndjson', mime: 'application/x-ndjson', description: 'Newline-delimited JSON records', category: 'Data' },

  // --- Email and network --------------------------------------------------
  { ext: 'eml', mime: 'message/rfc822', description: 'Email message file', category: 'Email' },
  { ext: 'msg', mime: 'application/vnd.ms-outlook', description: 'Outlook message file', category: 'Email' },
  { ext: 'p7s', mime: 'application/pkcs7-signature', description: 'PKCS#7 signed document', category: 'Email' },
  { ext: 'pem', mime: 'application/x-pem-file', description: 'PEM encoded certificate or key', category: 'Security' },
  { ext: 'crt', mime: 'application/x-x509-ca-cert', description: 'X.509 certificate', category: 'Security' },
  { ext: 'cer', mime: 'application/x-x509-ca-cert', description: 'X.509 certificate', category: 'Security' },
  { ext: 'der', mime: 'application/x-x509-ca-cert', description: 'DER encoded certificate', category: 'Security' },
  { ext: 'key', mime: 'application/pkcs8', description: 'Private key file', category: 'Security' },
  { ext: 'p12', mime: 'application/x-pkcs12', description: 'PKCS#12 key and certificate bundle', category: 'Security' },
  { ext: 'pfx', mime: 'application/x-pkcs12', description: 'PKCS#12 key and certificate bundle', category: 'Security' },
  { ext: 'gpg', mime: 'application/pgp-encrypted', description: 'OpenPGP encrypted file', category: 'Security' },
  { ext: 'asc', mime: 'application/pgp-signature', description: 'OpenPGP signed or encrypted file', category: 'Security' },

  // --- 3D, CAD and design -------------------------------------------------
  { ext: 'obj', mime: 'model/obj', description: 'Wavefront 3D model', category: '3D' },
  { ext: 'fbx', mime: 'application/octet-stream', description: 'Autodesk FBX 3D model', category: '3D' },
  { ext: 'gltf', mime: 'model/gltf+json', description: 'glTF 3D model', category: '3D' },
  { ext: 'glb', mime: 'model/gltf-binary', description: 'Binary glTF 3D model', category: '3D' },
  { ext: 'stl', mime: 'model/stl', description: 'STL 3D mesh', category: '3D' },
  { ext: 'blend', mime: 'application/x-blender', description: 'Blender scene file', category: '3D' },
  { ext: 'dwg', mime: 'image/vnd.dwg', description: 'AutoCAD drawing', category: '3D' },
  { ext: 'dxf', mime: 'image/vnd.dxf', description: 'AutoCAD interchange drawing', category: '3D' },
  { ext: 'sketch', mime: 'application/octet-stream', description: 'Sketch design document', category: '3D' },
  { ext: 'fig', mime: 'application/octet-stream', description: 'Figma design document', category: '3D' },

  // --- Misc ---------------------------------------------------------------
  { ext: 'epub2', mime: 'application/epub+zip', description: 'eBook (legacy extension)', category: 'Document' },
  { ext: 'desktop', mime: 'application/x-desktop', description: 'Freedesktop entry file', category: 'Config' },
  { ext: 'service', mime: 'application/x-desktop', description: 'systemd unit file', category: 'Config' },
  { ext: 'env', mime: 'text/plain', description: 'Environment variable file', category: 'Config' },
  { ext: 'lock', mime: 'text/plain', description: 'Dependency lock file', category: 'Config' },
  { ext: 'mk', mime: 'text/x-makefile', description: 'Makefile build script', category: 'Code' },
  { ext: 'dockerfile', mime: 'text/x-dockerfile', description: 'Docker build instructions', category: 'Code' },
  { ext: 'gitignore', mime: 'text/plain', description: 'Git ignore rules', category: 'Config' },
  { ext: 'reg', mime: 'text/plain', description: 'Windows registry export', category: 'Config' },
  { ext: 'bak', mime: 'application/octet-stream', description: 'Backup copy of a file', category: 'Misc' },
  { ext: 'tmp', mime: 'application/octet-stream', description: 'Temporary file', category: 'Misc' },
  { ext: 'swf', mime: 'application/x-shockwave-flash', description: 'Flash animation', category: 'Misc' },
]

const MIME_BY_EXT = new Map<string, MimeEntry>()

for (const entry of MIME_TABLE) {
  if (!MIME_BY_EXT.has(entry.ext)) MIME_BY_EXT.set(entry.ext, entry)
}

/** Look up a MIME entry by extension (with or without the leading dot). */
export function lookupMime(ext: string): MimeEntry | null {
  const key = ext.trim().replace(/^\./, '').toLowerCase()
  return MIME_BY_EXT.get(key) ?? null
}

/** Every distinct category in the table, alphabetically. */
export const MIME_CATEGORIES: string[] = Array.from(
  new Set(MIME_TABLE.map((entry) => entry.category)),
).sort()

/**
 * Filter the table by a free-text query and an optional category.
 *
 * The query is matched against the extension, the MIME type, the description
 * and the category, so "png image" and "image/png" both find the PNG row.
 */
export function searchMime(query: string, category?: string): MimeEntry[] {
  const needle = query.trim().toLowerCase().replace(/^\./, '')
  return MIME_TABLE.filter((entry) => {
    if (category && entry.category !== category) return false
    if (!needle) return true
    return (
      entry.ext.includes(needle) ||
      entry.mime.toLowerCase().includes(needle) ||
      entry.description.toLowerCase().includes(needle) ||
      entry.category.toLowerCase().includes(needle)
    )
  })
}
