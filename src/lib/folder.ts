import { unzip } from 'fflate'
import { selectExportFiles } from './parse'

/** A file plus its path inside the export (usually starting with the export folder's own name). */
export interface FolderFile { path: string; file: Blob }
export interface ExportFolder { name: string; files: FolderFile[] }

const toFolder = (files: FolderFile[]): ExportFolder | null =>
  files.length ? { name: files[0].path.split('/')[0], files } : null

/** From an <input type="file" webkitdirectory>. */
export function folderFromInput(list: FileList): ExportFolder | null {
  return toFolder([...list].map(file => ({ path: file.webkitRelativePath, file })))
}

async function walk(entry: FileSystemEntry): Promise<FolderFile[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))
    return [{ path: entry.fullPath.replace(/^\//, ''), file }]
  }
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const children: FileSystemEntry[] = []
  // readEntries returns batches; an empty one means the end.
  for (;;) {
    const batch = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
    if (!batch.length) break
    children.push(...batch)
  }
  return (await Promise.all(children.map(walk))).flat()
}

export const isZip = (file: File) => /\.zip$/i.test(file.name) || /zip/.test(file.type)

/** From a .zip export (what Letterboxd gives you on mobile). Only the CSVs are extracted. */
export async function folderFromZip(zip: File): Promise<ExportFolder> {
  const data = new Uint8Array(await zip.arrayBuffer())
  const entries = await new Promise<Record<string, Uint8Array>>((resolve, reject) =>
    unzip(data, { filter: f => /\.csv$/i.test(f.name) }, (err, out) => (err ? reject(err) : resolve(out))),
  ).catch(() => { throw new Error(`Couldn't open ${zip.name} - is it a valid .zip?`) })
  const files = Object.entries(entries).map(([path, bytes]) => ({ path, file: new Blob([bytes as BlobPart]) }))
  return { name: zip.name, files }
}

/** From a drop event: one folder or one .zip. Null for anything else. */
export async function folderFromDrop(dropped: DataTransfer): Promise<ExportFolder | null> {
  // Must be read before the first await: the browser empties the list after the event.
  const entries = [...dropped.items].flatMap(item => item.webkitGetAsEntry() ?? [])
  const files = [...dropped.files]
  if (entries.length === 1 && entries[0].isDirectory) return toFolder(await walk(entries[0]))
  if (files.length === 1 && isZip(files[0])) return folderFromZip(files[0])
  return null
}

export async function readExportFolder(folder: ExportFolder): Promise<Record<string, string>> {
  const byPath = new Map(folder.files.map(f => [f.path, f.file]))
  const selected = Object.entries(selectExportFiles([...byPath.keys()]))
  const files = Object.fromEntries(
    await Promise.all(selected.map(async ([key, path]) => [key, await byPath.get(path)!.text()] as const)),
  )
  if (!files['diary.csv'] && !files['watched.csv']) {
    throw new Error('That export has no diary.csv/watched.csv - is it a Letterboxd export?')
  }
  return files
}
