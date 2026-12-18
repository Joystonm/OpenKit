/** ZIP packaging helper built on jszip. */

import JSZip from 'jszip'

export interface ZipEntry {
  /** Path inside the archive. */
  name: string
  /** File contents. */
  data: Blob | Uint8Array | string
}

/** Bundle a list of files into a zipped blob. */
export async function createZip(entries: ZipEntry[]): Promise<Blob> {
  const zip = new JSZip()
  for (const entry of entries) {
    zip.file(entry.name, entry.data)
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
}
