import { expect, test } from 'vitest'
import { readExportFolder } from '../src/lib/folder'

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
