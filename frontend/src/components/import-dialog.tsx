'use client'

import { useState } from 'react'
import { FaDownload, FaTriangleExclamation, FaXmark } from 'react-icons/fa6'

import DriveConnectButton from './drive-connect-button'
import api from '../lib/api'
import { apiErrorMessage } from '../lib/api-error'
import { extractDriveFolderId, validateFolderId } from '../lib/validation'

type ImportResult = {
  imported: number
  skipped: number
  scanned?: number
  total?: number
  errors?: string[]
}

type Props = {
  open: boolean
  mode: 'drive' | 'talks'
  library?: 'teaching' | 'sow1' | 'sow2'
  returnPath?: string
  onClose: () => void
  onImported: () => void
}

type TalksResult = ImportResult & { source: string }

/** Admin migration dialog: registers content that already exists in Drive or on YouTube. */
export default function ImportDialog({
  open,
  mode,
  library,
  returnPath,
  onClose,
  onImported,
}: Props) {
  const [folderInput, setFolderInput] = useState('')
  const [lines, setLines] = useState('')
  const [topic, setTopic] = useState('General')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<TalksResult | null>(null)

  if (!open) return null

  async function run(action: () => Promise<ImportResult>, source: string) {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const response = await action()
      setResult({ ...response, source })
      onImported()
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'The import could not be completed.'))
    } finally {
      setBusy(false)
    }
  }

  async function importDrive() {
    const folderId = extractDriveFolderId(folderInput)
    const folderError = folderInput.trim() && !folderId ? validateFolderId(folderInput) : ''
    if (folderError) {
      setError(folderError)
      return
    }
    await run(async () => {
      const response = await api.post<ImportResult>(`/gdrive/${library}/import`, null, {
        params: folderId ? { folder_id: folderId } : {},
      })
      return response.data
    }, 'Google Drive')
  }

  async function importOldSite() {
    await run(async () => {
      const response = await api.post<ImportResult>('/api/jfcm-talks/videos/import-old')
      return response.data
    }, 'old website')
  }

  async function importPastedLinks() {
    if (!lines.trim()) {
      setError('Paste at least one YouTube link, or use the old website button above.')
      return
    }
    await run(async () => {
      const response = await api.post<ImportResult>('/api/jfcm-talks/videos/import', {
        lines,
        topic,
      })
      return response.data
    }, 'pasted links')
  }

  const title = mode === 'drive' ? 'Import from Google Drive' : 'Import JFCM Talks'

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-[#102114]/60 p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-dialog-title"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#fdfdf9] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#d9dfd5] px-6 py-5">
          <div>
            <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">TRANSFER CONTENT</p>
            <h2 id="import-dialog-title" className="mt-1 text-xl font-black text-[#1e3020]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close import dialog"
            className="grid h-9 w-9 place-items-center text-[#536451] hover:bg-[#edf2ea] disabled:opacity-50"
          >
            <FaXmark className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-6">
          {mode === 'drive' ? (
            <>
              <p className="text-sm leading-6 text-[#52614f]">
                Files already in Google Drive are registered here without re-uploading them.
                Every connected Drive account is scanned. Leave the folder blank to scan the whole Drive,
                or paste a folder link to limit the import.
              </p>
              <label className="block text-sm font-bold text-[#304532]">
                Google Drive folder link <span className="font-normal text-[#879286]">(optional)</span>
                <input
                  value={folderInput}
                  onChange={(event) => setFolderInput(event.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]"
                />
              </label>
              <DriveConnectButton library={library ?? 'teaching'} returnPath={returnPath ?? '/features/dashboard'} />
              <button
                type="button"
                onClick={() => void importDrive()}
                disabled={busy}
                className="inline-flex h-11 items-center gap-3 bg-[#1e512c] px-5 text-sm font-bold tracking-[0.1em] text-white hover:bg-[#153d20] disabled:opacity-60"
              >
                <FaDownload className="h-3.5 w-3.5" />
                {busy ? 'IMPORTING...' : 'IMPORT EXISTING FILES'}
              </button>
            </>
          ) : (
            <>
              <p className="text-sm leading-6 text-[#52614f]">
                Pull every talk from the old website in one click, or paste YouTube links below.
                Videos stay on YouTube — only the links and details are copied here.
              </p>
              <button
                type="button"
                onClick={() => void importOldSite()}
                disabled={busy}
                className="inline-flex h-11 items-center gap-3 bg-[#28776f] px-5 text-sm font-bold tracking-[0.1em] text-white hover:bg-[#1d5c56] disabled:opacity-60"
              >
                <FaDownload className="h-3.5 w-3.5" />
                {busy ? 'IMPORTING...' : 'IMPORT FROM OLD WEBSITE'}
              </button>
              <div className="border-t border-[#d9dfd5] pt-5">
                <label className="block text-sm font-bold text-[#304532]">
                  Or paste YouTube links
                  <textarea
                    value={lines}
                    onChange={(event) => setLines(event.target.value)}
                    rows={6}
                    placeholder={'Title | https://www.youtube.com/watch?v=...\nhttps://youtu.be/...'}
                    className="mt-2 w-full border border-[#cbd4c8] bg-white px-3 py-2 font-normal outline-none focus:border-[#28776f]"
                  />
                </label>
                <p className="mt-2 text-xs text-[#738371]">One link per line. Prefix with a title and | to set it.</p>
                <label className="mt-4 block text-sm font-bold text-[#304532]">
                  Default topic
                  <input
                    value={topic}
                    maxLength={80}
                    onChange={(event) => setTopic(event.target.value)}
                    className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void importPastedLinks()}
                  disabled={busy}
                  className="mt-4 inline-flex h-11 items-center gap-3 border border-[#28776f] px-5 text-sm font-bold tracking-[0.1em] text-[#1d5c56] hover:bg-[#edf4f2] disabled:opacity-60"
                >
                  IMPORT PASTED LINKS
                </button>
              </div>
            </>
          )}

          {error && (
            <p className="flex gap-2 border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25]" role="alert">
              <FaTriangleExclamation className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </p>
          )}

          {result && (
            <div className="border border-[#b8cdb3] bg-[#eff5ec] px-4 py-3 text-sm text-[#2f5733]" role="status">
              <p className="font-black">
                Imported {result.imported} from {result.source}.
                {typeof result.scanned === 'number' && ` Scanned ${result.scanned} Drive files.`}
                {typeof result.total === 'number' && ` Found ${result.total} entries.`}
                {' '}Skipped {result.skipped} (duplicate or invalid).
              </p>
              {result.errors && result.errors.length > 0 && (
                <ul className="mt-2 max-h-28 list-disc overflow-y-auto pl-5 text-xs text-[#843b25]">
                  {result.errors.slice(0, 10).map((message, index) => <li key={index}>{message}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[#d9dfd5] px-6 py-5">
          <button
            type="button"
            onClick={onClose}
            className="h-11 border border-[#cbd4c8] px-6 text-xs font-black tracking-[0.12em] text-[#435340] hover:bg-[#edf2ea]"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  )
}
