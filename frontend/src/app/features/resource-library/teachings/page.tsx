'use client'

import Link from 'next/link'
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react'
import {
  FaArrowLeft,
  FaArrowUpRightFromSquare,
  FaBookOpen,
  FaBoxArchive,
  FaDownload,
  FaFileArrowUp,
  FaFileLines,
  FaFilter,
  FaFolderOpen,
  FaMagnifyingGlass,
  FaPlus,
  FaRotateLeft,
  FaTrash,
  FaXmark,
} from 'react-icons/fa6'

import ConfirmDialog from '../../../../components/confirm-dialog'
import DriveConnectButton from '../../../../components/drive-connect-button'
import FieldError from '../../../../components/field-error'
import ImportDialog from '../../../../components/import-dialog'
import PortalShell from '../../../../components/portal-shell'
import api from '../../../../lib/api'
import { apiErrorMessage } from '../../../../lib/api-error'
import {
  extractDriveFolderId,
  validateDriveFolder,
  validateTitle,
  validateTopic,
  validateUploadFile,
} from '../../../../lib/validation'

type TeachingFile = {
  id: string
  name: string
  mimeType?: string
  size?: string | number
  createdTime?: string
  webViewLink?: string
  description?: string
  status?: string
  driveAccount?: string
}

type Member = { role: string }

type TeachingDetails = {
  title: string
  topic: string
}

function getTeachingDetails(file: TeachingFile): TeachingDetails {
  const match = file.description?.match(/Title:\s*(.*?)\s*\|\s*Category:\s*(.*)/i)
  return {
    title: match?.[1]?.trim() || file.name,
    topic: match?.[2]?.trim() || 'General',
  }
}

function formatFileSize(value?: string | number) {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return 'File'
  const units = ['B', 'KB', 'MB', 'GB']
  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${Math.round((bytes / 1024 ** power) * 10) / 10} ${units[power]}`
}

function formatDate(value?: string) {
  if (!value) return 'No date available'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? 'No date available' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function TeachingsPage() {
  const [files, setFiles] = useState<TeachingFile[]>([])
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'title'>('newest')
  const [isLoading, setIsLoading] = useState(false)
  const [isPreview, setIsPreview] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [fileToUpload, setFileToUpload] = useState<File | null>(null)
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadTopic, setUploadTopic] = useState('')
  const [folderLink, setFolderLink] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [uploadFieldErrors, setUploadFieldErrors] = useState<Record<string, string>>({})
  const [isUploading, setIsUploading] = useState(false)
  const [pendingAction, setPendingAction] = useState<{ kind: 'archive' | 'delete'; file: TeachingFile } | null>(null)
  const [isActing, setIsActing] = useState(false)

  async function loadTeachings(nextStatus: typeof statusFilter = statusFilter) {
    if (!localStorage.getItem('token')) {
      setIsPreview(true)
      return
    }

    setIsPreview(false)
    setIsLoading(true)
    setLoadError('')
    try {
      const [filesResponse, memberResponse] = await Promise.all([
        api.get<{ files?: TeachingFile[] }>('/gdrive/teaching/list-files', {
          params: { status: nextStatus },
        }),
        api.get<Member>('/auth/me'),
      ])
      setFiles(filesResponse.data.files ?? [])
      setIsAdmin(memberResponse.data.role.toLowerCase() === 'admin')
    } catch {
      setLoadError('The teaching library could not be reached right now.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadTeachings(statusFilter)
  }, [statusFilter])

  const topics = useMemo(() => Array.from(new Set(files.map((file) => getTeachingDetails(file).topic))).sort(), [files])
  const filteredFiles = useMemo(() => {
    const searchTerm = query.trim().toLowerCase()
    return files
      .filter((file) => {
        const details = getTeachingDetails(file)
        const matchesTopic = topic === 'all' || details.topic === topic
        const matchesSearch = !searchTerm || `${details.title} ${details.topic} ${file.name}`.toLowerCase().includes(searchTerm)
        return matchesTopic && matchesSearch
      })
      .sort((first, second) => {
        if (sortOrder === 'title') return getTeachingDetails(first).title.localeCompare(getTeachingDetails(second).title)
        const firstDate = new Date(first.createdTime ?? 0).valueOf()
        const secondDate = new Date(second.createdTime ?? 0).valueOf()
        return sortOrder === 'newest' ? secondDate - firstDate : firstDate - secondDate
      })
  }, [files, query, sortOrder, topic])

  function resetUpload() {
    setFileToUpload(null)
    setUploadTitle('')
    setUploadTopic('')
    setFolderLink('')
    setUploadError('')
    setUploadFieldErrors({})
    setIsUploadOpen(false)
  }

  function clearFilters() {
    setQuery('')
    setTopic('all')
    setStatusFilter('active')
    setSortOrder('newest')
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selectedFile = event.target.files?.[0] ?? null
    setFileToUpload(selectedFile)
    const fileError = selectedFile ? validateUploadFile(selectedFile) : 'Choose a file to upload.'
    setUploadFieldErrors((current) => ({ ...current, file: fileError }))
    if (selectedFile && !fileError && !uploadTitle) setUploadTitle(selectedFile.name.replace(/\.[^.]+$/, ''))
  }

  async function uploadTeaching(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = {
      file: fileToUpload ? validateUploadFile(fileToUpload) : 'Choose a file to upload.',
      title: validateTitle(uploadTitle),
      topic: validateTopic(uploadTopic),
      folderId: validateDriveFolder(folderLink),
    }
    setUploadFieldErrors(errors)
    if (Object.values(errors).some(Boolean) || !fileToUpload) return

    setIsUploading(true)
    setUploadError('')
    const formData = new FormData()
    formData.append('file', fileToUpload)
    formData.append('title', uploadTitle.trim())
    formData.append('category', uploadTopic.trim())
    formData.append('folder_id', extractDriveFolderId(folderLink))
    formData.append('make_public', 'true')

    try {
      // Let the browser set the multipart boundary. Forcing the header without
      // a boundary makes Spring reject the request before it reaches the upload code.
      await api.post('/gdrive/teaching/upload', formData)
      resetUpload()
      setStatusFilter('active')
      await loadTeachings('active')
    } catch (error) {
      setUploadError(apiErrorMessage(error, 'The upload did not complete. Check the selected Google Drive folder and try again.'))
    } finally {
      setIsUploading(false)
    }
  }

  async function changeFileStatus(file: TeachingFile, nextStatus: 'active' | 'archived') {
    if (nextStatus === 'archived') {
      setPendingAction({ kind: 'archive', file })
      return
    }
    try {
      await api.patch(`/gdrive/teaching/restore-file/${encodeURIComponent(file.id)}`)
      await loadTeachings()
    } catch (error) {
      setLoadError(apiErrorMessage(error, 'The teaching could not be restored.'))
    }
  }

  function permanentlyDelete(file: TeachingFile) {
    setPendingAction({ kind: 'delete', file })
  }

  async function confirmPendingAction() {
    if (!pendingAction || isActing) return
    const { kind, file } = pendingAction
    setIsActing(true)
    try {
      if (kind === 'archive') {
        await api.patch(`/gdrive/teaching/archive-file/${encodeURIComponent(file.id)}`)
      } else {
        await api.delete(`/gdrive/teaching/delete-file/${encodeURIComponent(file.id)}`)
      }
      await loadTeachings()
    } catch (error) {
      setLoadError(apiErrorMessage(error,
        kind === 'archive'
          ? 'The teaching could not be archived.'
          : 'The teaching could not be permanently deleted.'))
    } finally {
      setIsActing(false)
      setPendingAction(null)
    }
  }

  const showEmptyState = !isLoading && !loadError && filteredFiles.length === 0
  const hasActiveFilters = Boolean(query) || topic !== 'all' || statusFilter !== 'active' || sortOrder !== 'newest'
  return (
    <PortalShell activeItem="resource-library" workspaceLabel="Teachings">
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <Link href="/features/resource-library" className="inline-flex items-center gap-2 text-sm font-bold text-[#245d34] transition-colors hover:text-[#173f22]"><FaArrowLeft className="h-3 w-3" aria-hidden="true" /> Resource library</Link>

        <section className="mt-7 border-b border-[#cfd7cb] pb-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">MINISTRY LIBRARY</p>
              <h1 className="mt-2 text-4xl font-black text-[#17281a] sm:text-5xl">Teachings</h1>
              <p className="mt-3 max-w-2xl text-base leading-7 text-[#5f6d5c]">Search and prepare materials for preaching, small groups, and ministry teaching.</p>
            </div>
            {isAdmin && <div className="flex flex-wrap gap-3"><button type="button" onClick={() => setIsImportOpen(true)} className="inline-flex h-11 items-center justify-center gap-3 border border-[#7e967d] px-5 text-sm font-bold tracking-[0.1em] text-[#245d34] transition-colors hover:bg-[#edf2ea]"><FaDownload className="h-3.5 w-3.5" aria-hidden="true" /> IMPORT FROM DRIVE</button><button type="button" onClick={() => setIsUploadOpen(true)} className="inline-flex h-11 items-center justify-center gap-3 bg-[#1e512c] px-5 text-sm font-bold tracking-[0.1em] text-white transition-colors hover:bg-[#153d20]"><FaPlus className="h-3.5 w-3.5" aria-hidden="true" /> ADD TEACHING</button></div>}
          </div>
        </section>

        <section className="border-b border-[#cfd7cb] py-6">
          <div className="mb-6 grid gap-px border border-[#d6ded3] bg-[#d6ded3] sm:grid-cols-3">
            <div className="bg-[#fdfdf9] px-4 py-3"><p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">MATERIALS</p><p className="mt-1 text-xl font-black text-[#1f3421]">{isLoading ? '—' : files.length}</p></div>
            <div className="bg-[#fdfdf9] px-4 py-3"><p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">TOPICS</p><p className="mt-1 text-xl font-black text-[#1f3421]">{isLoading ? '—' : topics.length}</p></div>
            <div className="bg-[#edf4eb] px-4 py-3"><p className="text-xs font-black tracking-[0.12em] text-[#637863]">LIBRARY STATUS</p><p className="mt-1 text-sm font-black text-[#2d5934]">{isPreview ? 'Preview ready' : 'Connected'}</p></div>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_11rem_9rem_9rem]">
            <label className="relative block">
              <span className="sr-only">Search teachings</span>
              <FaMagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738371]" aria-hidden="true" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} type="search" placeholder="Search by title or topic" className="h-12 w-full border border-[#cbd4c8] bg-white pl-11 pr-4 text-sm text-[#1e3020] outline-none transition-colors placeholder:text-[#8b9688] focus:border-[#2c6138] focus:ring-2 focus:ring-[#2c6138]/15" />
            </label>
            <label className="relative block">
              <span className="sr-only">Filter by topic</span>
              <FaFilter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#738371]" aria-hidden="true" />
              <select value={topic} onChange={(event) => setTopic(event.target.value)} className="h-12 w-full appearance-none border border-[#cbd4c8] bg-white pl-9 pr-3 text-sm font-semibold text-[#304532] outline-none focus:border-[#2c6138] focus:ring-2 focus:ring-[#2c6138]/15"><option value="all">All topics</option>{topics.map((item) => <option key={item} value={item}>{item}</option>)}</select>
            </label>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="h-12 w-full border border-[#cbd4c8] bg-white px-3 text-sm font-semibold text-[#304532] outline-none focus:border-[#2c6138] focus:ring-2 focus:ring-[#2c6138]/15"><option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option></select>
            <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as typeof sortOrder)} className="h-12 w-full border border-[#cbd4c8] bg-white px-3 text-sm font-semibold text-[#304532] outline-none focus:border-[#2c6138] focus:ring-2 focus:ring-[#2c6138]/15"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A-Z</option></select>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 text-sm text-[#6b7869]"><p>{isLoading ? 'Loading materials...' : `${filteredFiles.length} ${filteredFiles.length === 1 ? 'teaching' : 'teachings'} shown`}</p><div className="flex items-center gap-3">{hasActiveFilters && <button type="button" onClick={clearFilters} className="font-bold text-[#245d34] hover:underline">Clear filters</button>}{isPreview && <p className="border border-[#d7c18c] bg-[#fff9e9] px-3 py-1 text-xs font-bold text-[#705e25]">PREVIEW MODE</p>}</div></div>
        </section>

        {loadError && <div className="mt-6 border border-[#d99a78] bg-[#fff4ed] px-4 py-3 text-sm text-[#843b25]" role="alert">{loadError}</div>}

        <section className="mt-6" aria-live="polite">
          {isLoading && <div className="grid divide-y divide-[#dfe4dc] border border-[#d4dbd1] bg-white">{[1, 2, 3, 4].map((item) => <div key={item} className="h-20 animate-pulse bg-[#f8faf6]" />)}</div>}
          {showEmptyState && <div className="grid min-h-72 place-items-center border border-dashed border-[#bdc8b9] bg-[#fdfdf9] px-6 text-center"><div><span className="mx-auto grid h-12 w-12 place-items-center bg-[#d9aa3b] text-white"><FaBookOpen className="h-5 w-5" aria-hidden="true" /></span><h2 className="mt-5 text-xl font-black text-[#1e3020]">{isPreview ? 'Teaching materials are ready for your library' : 'No teachings found'}</h2><p className="mt-2 max-w-md text-sm leading-6 text-[#657363]">{isPreview ? 'Sign in with a member account to load the live Google Drive materials.' : 'Try another topic or clear the search field.'}</p></div></div>}
          {!isLoading && filteredFiles.length > 0 && <div className="divide-y divide-[#dfe4dc] border border-[#d4dbd1] bg-[#fdfdf9]">{filteredFiles.map((file) => { const details = getTeachingDetails(file); return <article key={file.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:px-6"><span className="grid h-11 w-11 shrink-0 place-items-center bg-[#f6ecd0] text-[#a87812]"><FaFileLines className="h-5 w-5" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-base font-black text-[#203222]">{details.title}</h2><span className="border border-[#d9e2d6] bg-[#eef3ec] px-2 py-0.5 text-xs font-bold text-[#557052]">{details.topic}</span>{file.status === 'archived' && <span className="border border-[#d9b58c] bg-[#fff2df] px-2 py-0.5 text-xs font-bold text-[#825a22]">Archived</span>}</div><p className="mt-1 text-sm text-[#70806d]">{file.name} · {formatFileSize(file.size)} · {formatDate(file.createdTime)}{file.driveAccount ? ` | Drive: ${file.driveAccount}` : ''}</p></div><div className="flex shrink-0 items-center gap-2">{file.webViewLink ? <a href={file.webViewLink} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-2 border border-[#7e967d] px-4 text-sm font-bold text-[#245d34] transition-colors hover:bg-[#e8eee4]">Open <FaArrowUpRightFromSquare className="h-3 w-3" aria-hidden="true" /></a> : <span className="inline-flex h-10 items-center gap-2 text-sm font-semibold text-[#879286]">Unavailable</span>}{isAdmin && (file.status === 'archived' ? <button type="button" onClick={() => void changeFileStatus(file, 'active')} className="inline-flex h-10 items-center gap-2 border border-[#9aab97] px-3 text-xs font-bold text-[#41643f] hover:bg-[#edf2ea]"><FaRotateLeft className="h-3.5 w-3.5" /> Restore</button> : <button type="button" onClick={() => void changeFileStatus(file, 'archived')} className="inline-flex h-10 items-center gap-2 border border-[#d5a28f] px-3 text-xs font-bold text-[#9b4b35] hover:bg-[#fff1ea]"><FaBoxArchive className="h-3.5 w-3.5" /> Archive</button>)}{isAdmin && <button type="button" onClick={() => void permanentlyDelete(file)} className="inline-flex h-10 items-center gap-2 border border-[#d99a78] px-3 text-xs font-bold text-[#9b4b35] hover:bg-[#fff1ea]" aria-label={`Permanently delete ${details.title}`} title="Permanently delete from Drive"><FaTrash className="h-3.5 w-3.5" /> Delete</button>}</div></article> })}</div>}
        </section>
      </div>

      {isUploadOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-[#102114]/55 p-5" role="dialog" aria-modal="true" aria-labelledby="upload-title"><form onSubmit={uploadTeaching} noValidate className="w-full max-w-xl bg-[#fdfdf9] shadow-2xl"><div className="flex items-center justify-between border-b border-[#d9dfd5] px-6 py-5"><div><p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">ADMIN UPLOAD</p><h2 id="upload-title" className="mt-1 text-xl font-black text-[#1e3020]">Add a teaching</h2></div><button type="button" onClick={resetUpload} className="grid h-9 w-9 place-items-center text-[#536451] hover:bg-[#edf2ea]" aria-label="Close upload dialog"><FaXmark className="h-5 w-5" /></button></div><div className="space-y-5 px-6 py-6"><label className="grid min-h-28 cursor-pointer place-items-center border border-dashed border-[#aebaaa] bg-[#f8faf6] px-4 text-center"><input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.png,.jpg,.jpeg,.gif,.webp,.mp3,.mp4,.zip" className="sr-only" onChange={chooseFile} /><FaFileArrowUp className="h-5 w-5 text-[#3e6c44]" /><span className="mt-2 text-sm font-bold text-[#345136]">{fileToUpload ? fileToUpload.name : 'Choose a file to upload'}</span><span className="mt-1 text-xs text-[#738371]">PDF, presentation, document, text, image, audio, video or ZIP, up to 25 MB</span></label><FieldError message={uploadFieldErrors.file} /><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold text-[#304532]">Title<input value={uploadTitle} maxLength={200} onChange={(event) => { setUploadTitle(event.target.value); setUploadFieldErrors((current) => ({ ...current, title: '' })) }} className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]" required /><FieldError message={uploadFieldErrors.title} /></label><label className="text-sm font-bold text-[#304532]">Topic<input value={uploadTopic} maxLength={80} onChange={(event) => { setUploadTopic(event.target.value); setUploadFieldErrors((current) => ({ ...current, topic: '' })) }} placeholder="Faith, Worship..." className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]" required /><FieldError message={uploadFieldErrors.topic} /></label></div><DriveConnectButton library="teaching" returnPath="/features/resource-library/teachings" /><label className="text-sm font-bold text-[#304532]">Google Drive folder link or ID<input value={folderLink} maxLength={500} onChange={(event) => { setFolderLink(event.target.value); setUploadFieldErrors((current) => ({ ...current, folderId: '' })) }} placeholder="https://drive.google.com/drive/folders/..." className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]" required /><FieldError message={uploadFieldErrors.folderId} /></label>{uploadError && <p className="border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25]">{uploadError}</p>}</div><div className="flex justify-end gap-3 border-t border-[#d9dfd5] px-6 py-5"><button type="button" onClick={resetUpload} className="h-10 px-4 text-sm font-bold text-[#536451] hover:bg-[#edf2ea]">Cancel</button><button type="submit" disabled={isUploading} className="inline-flex h-10 items-center gap-2 bg-[#1e512c] px-4 text-sm font-bold text-white disabled:bg-[#7b927d]"><FaFileArrowUp className="h-3.5 w-3.5" />{isUploading ? 'Uploading...' : 'Upload teaching'}</button></div></form></div>}

      <ImportDialog
        open={isImportOpen}
        mode="drive"
        library="teaching"
        returnPath="/features/resource-library/teachings"
        onClose={() => setIsImportOpen(false)}
        onImported={() => { void loadTeachings() }}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.kind === 'delete' ? 'Permanently delete teaching' : 'Archive teaching'}
        message={pendingAction
          ? pendingAction.kind === 'delete'
            ? `Permanently delete "${getTeachingDetails(pendingAction.file).title}"? This removes the file from Google Drive and the library. This cannot be undone.`
            : `Archive "${getTeachingDetails(pendingAction.file).title}"? It will be hidden from the teaching library. You can restore it later from the Archived view.`
          : ''}
        confirmLabel={pendingAction?.kind === 'delete' ? 'DELETE PERMANENTLY' : 'ARCHIVE'}
        tone={pendingAction?.kind === 'delete' ? 'danger' : 'archive'}
        busy={isActing}
        onConfirm={confirmPendingAction}
        onCancel={() => setPendingAction(null)}
      />
    </PortalShell>
  )
}
