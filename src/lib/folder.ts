import { selectExportFiles } from './parse'

/** A file plus its path, starting with the chosen folder's own name. */
export interface FolderFile { path: string; file: File }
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

/** From a drop event. Null unless exactly one folder was dropped. */
export async function folderFromDrop(dropped: DataTransfer): Promise<ExportFolder | null> {
  // Must be read before the first await: the browser empties the list after the event.
  const entries = [...dropped.items].flatMap(item => item.webkitGetAsEntry() ?? [])
  if (entries.length !== 1 || !entries[0].isDirectory) return null
  return toFolder(await walk(entries[0]))
}

export async function readExportFolder(folder: ExportFolder): Promise<Record<string, string>> {
  const byPath = new Map(folder.files.map(f => [f.path, f.file]))
  const selected = Object.entries(selectExportFiles([...byPath.keys()]))
  const files = Object.fromEntries(
    await Promise.all(selected.map(async ([key, path]) => [key, await byPath.get(path)!.text()] as const)),
  )
  if (!files['diary.csv'] && !files['watched.csv']) {
    throw new Error('That folder has no diary.csv/watched.csv - is it a Letterboxd export?')
  }
  return files
}
