import { strToU8, zipSync } from 'fflate'
import { expect, test } from 'vitest'
import { folderFromZip, readExportFolder } from '../src/lib/folder'

const folder = (files: Record<string, string>) => ({
  name: 'letterboxd-me',
  files: Object.entries(files).map(([path, text]) => ({ path: `letterboxd-me/${path}`, file: new File([text], path) })),
})

test('reads the export CSVs and ignores deleted, orphaned and unrelated files', async () => {
  const files = await readExportFolder(folder({
    '.DS_Store': 'junk', 'deleted/diary.csv': 'deleted', 'orphaned/diary.csv': 'orphaned', 'likes/reviews.csv': 'liked',
    'diary.csv': 'diary', 'reviews.csv': 'mine', 'likes/films.csv': 'films', 'lists/top.csv': 'top',
  }))
  expect(files).toEqual({ 'diary.csv': 'diary', 'reviews.csv': 'mine', 'likes/films.csv': 'films', 'lists/top.csv': 'top' })
})

test('rejects a folder that is not an export', async () => {
  await expect(readExportFolder(folder({ 'photo.csv': 'x' }))).rejects.toThrow('is it a Letterboxd export?')
})

test('reads the export CSVs from a .zip, with or without a top-level folder', async () => {
  const csvs = { 'diary.csv': 'diary', 'likes/films.csv': 'films', 'deleted/diary.csv': 'deleted', 'photo.jpg': 'x' }
  const zip = (prefix: string) => new File(
    [zipSync(Object.fromEntries(Object.entries(csvs).map(([p, t]) => [prefix + p, strToU8(t)]))) as BlobPart], 'letterboxd-me.zip',
  )
  for (const prefix of ['', 'letterboxd-me/']) {
    const folder = await folderFromZip(zip(prefix))
    expect(folder.name).toBe('letterboxd-me.zip')
    expect(await readExportFolder(folder)).toEqual({ 'diary.csv': 'diary', 'likes/films.csv': 'films' })
  }
})

test('rejects a file that is not a zip', async () => {
  await expect(folderFromZip(new File(['nope'], 'x.zip'))).rejects.toThrow('valid .zip')
})
