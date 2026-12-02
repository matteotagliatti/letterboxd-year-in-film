import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState, type DragEvent } from 'react'
import { About } from '../components/About'
import { LookupProgress } from '../components/LookupProgress'
import { Button, ExternalLink, Panel, PanelTitle, Text } from '../components/ui'
import { filmCache } from '../lib/cache'
import { folderFromDrop, folderFromInput, folderFromZip, readExportFolder, type ExportFolder } from '../lib/folder'
import { errorMessage, metaQuery } from '../lib/queries'
import { createSession, sessionStore } from '../lib/session'

export const Route = createFileRoute('/')({ component: Setup })

const KEY_STORAGE = 'lbx-tmdb-key'

function Setup() {
  const queryClient = useQueryClient()
  const navigate = Route.useNavigate()
  const [folder, setFolder] = useState<ExportFolder | null>(null)
  const [dragging, setDragging] = useState(false)
  const [apiKey, setApiKey] = useState(() => localStorage.getItem(KEY_STORAGE) ?? '')
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null)

  const build = useMutation({
    mutationFn: async (chosen: ExportFolder) => {
      const key = apiKey.trim()
      localStorage.setItem(KEY_STORAGE, key)
      const session = createSession(await readExportFolder(chosen), key)
      queryClient.removeQueries({ queryKey: ['film-meta'] })
      await queryClient.fetchQuery(metaQuery(session, 'priority'))
      return session
    },
    onMutate: () => setNotice(null),
    onSuccess: session => {
      sessionStore.setState(() => session)
      return navigate({ to: '/stats/$year', params: { year: session.defaultYear } })
    },
    onError: e => setNotice({ text: errorMessage(e), ok: false }),
  })

  const clearCache = useMutation({
    mutationFn: () => filmCache.clear(),
    onSuccess: () => setNotice({ text: 'Film cache cleared.', ok: true }),
    onError: e => setNotice({ text: errorMessage(e), ok: false }),
  })

  const choose = (chosen: ExportFolder) => {
    setFolder(chosen)
    setNotice(null)
  }
  const load = async (get: () => Promise<ExportFolder | null>, failText: string) => {
    try {
      const loaded = await get()
      if (loaded) choose(loaded)
      else setNotice({ text: failText, ok: false })
    } catch (e) {
      setNotice({ text: errorMessage(e), ok: false })
    }
  }
  const onDrop = (ev: DragEvent) => {
    ev.preventDefault()
    setDragging(false)
    return load(() => folderFromDrop(ev.dataTransfer), 'Please drop the whole export folder or its .zip file.')
  }
  const pickLink = 'cursor-pointer text-blue underline decoration-blue/50 underline-offset-2 hover:text-green focus-within:text-green'

  if (build.isPending) return <LookupProgress tmdb={!!apiKey.trim()} />

  return (
    <>
      <Panel id="setup">
        <PanelTitle flush>Show my Year in Film</PanelTitle>
        <Text muted>This recreates Letterboxd's paid "Year in Film" stats page from your own data export - free, entirely in your browser.</Text>
        <Text>
          1. Export your data from{' '}
          <ExternalLink href="https://letterboxd.com/settings/data/">letterboxd.com/settings/data</ExternalLink>{' '}
          and drop the whole folder (or the .zip) here:
        </Text>
        <div
          id="drop-zone"
          className={`relative my-3 rounded-lg border-2 border-dashed p-10 text-center focus-within:border-blue ${folder || dragging ? 'border-green text-white' : 'border-edge'}`}
          onDragOver={ev => { ev.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <p>{folder ? `Ready: ${folder.name}` : <>Drop your <code>letterboxd-*</code> folder or .zip here</>}</p>
          <p className="mt-2 text-muted">
            or choose a{' '}
            <label className={pickLink}>
              folder
              <input
                type="file" webkitdirectory="" className="sr-only" aria-label="Letterboxd export folder"
                onChange={ev => { const list = ev.target.files; if (list?.length) load(async () => folderFromInput(list), 'That folder is empty.'); ev.target.value = '' }}
              />
            </label>
            {' '}or a{' '}
            <label className={pickLink}>
              .zip file
              <input
                type="file" accept=".zip,application/zip" className="sr-only" aria-label="Letterboxd export .zip"
                onChange={ev => { const zip = ev.target.files?.[0]; if (zip) load(() => folderFromZip(zip), ''); ev.target.value = '' }}
              />
            </label>
          </p>
        </div>
        <details className="my-4">
          <summary className="cursor-pointer text-muted in-open:mb-2 in-open:text-white">Optional: use TMDB for more detail</summary>
          <p className="mt-2.5 mb-3.5 text-muted">
            Films are looked up for free with no signup by default. Adding a TMDB API key also gets you spoken
            languages, full cast &amp; crew (composers, cinematographers, producers), and precise country data for
            the world map - otherwise it's unnecessary.
          </p>
          <p className="mt-2.5 mb-3.5">
            Create a free account at{' '}
            <ExternalLink href="https://www.themoviedb.org/signup">themoviedb.org</ExternalLink>, then
            Settings → API → request a key (choose "Developer"), and paste the "API Key (v3 auth)" below.
          </p>
          <input
            className="mt-2.5 w-full rounded-sm border border-edge bg-card p-2.5 text-sm text-white"
            type="password" placeholder="TMDB API key" aria-label="TMDB API key" autoComplete="off"
            value={apiKey} onChange={ev => setApiKey(ev.target.value)}
          />
        </details>
        <Text muted>
          Everything runs in your browser - your data is never uploaded anywhere; only film titles are sent, to
          Cinemeta by default or TMDB when you supply a key.
        </Text>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!folder} onClick={() => folder && build.mutate(folder)}>Build my stats</Button>
          <Button ghost onClick={() => clearCache.mutate()}>Clear film cache</Button>
        </div>
        {notice && <p role="status" className={`my-3.5 ${notice.ok ? 'text-green' : 'text-danger'}`}>{notice.text}</p>}
      </Panel>
      <About />
    </>
  )
}
