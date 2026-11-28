'use client'

import Link from 'next/link'
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react'
import { FaArrowLeft, FaArrowUpRightFromSquare, FaBookOpen, FaBoxArchive, FaDownload, FaFileArrowUp, FaFileLines, FaFilter, FaFolderOpen, FaGraduationCap, FaMagnifyingGlass, FaPlus, FaRotateLeft, FaTrash, FaXmark } from 'react-icons/fa6'

import ConfirmDialog from './confirm-dialog'
import DriveConnectButton from './drive-connect-button'
import FieldError from './field-error'
import ImportDialog from './import-dialog'
import PortalShell from './portal-shell'
import api from '../lib/api'
import { apiErrorMessage } from '../lib/api-error'
import { extractDriveFolderId, validateDriveFolder, validateTitle, validateTopic, validateUploadFile } from '../lib/validation'

type ModuleFile = { id: string; name: string; size?: string | number; createdTime?: string; webViewLink?: string; description?: string; status?: string; driveAccount?: string }
type ModuleProps = { level: 1 | 2 }

const moduleConfig = {
  1: { title: 'School of Workers 1', shortTitle: 'SOW 1', subtitle: 'Foundational modules for believers stepping into active ministry.', endpoint: '/gdrive/sow1', library: 'sow1' as const, returnPath: '/features/school-of-workers/sow1', accent: 'bg-[#7b5746]', soft: 'bg-[#f3ebe7]', color: 'text-[#704836]' },
  2: { title: 'School of Workers 2', shortTitle: 'SOW 2', subtitle: 'Continuing modules for workers ready for deeper preparation.', endpoint: '/gdrive/sow2', library: 'sow2' as const, returnPath: '/features/school-of-workers/sow2', accent: 'bg-[#596f96]', soft: 'bg-[#e9eef7]', color: 'text-[#3f5b82]' },
}

function details(file: ModuleFile) {
  const match = file.description?.match(/Title:\s*(.*?)\s*\|\s*Category:\s*(.*)/i)
  return { title: match?.[1]?.trim() || file.name, topic: match?.[2]?.trim() || 'General' }
}

function formatDate(value?: string) {
  if (!value) return 'No date available'
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? 'No date available' : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatSize(value?: string | number) {
  const bytes = Number(value)
  if (!Number.isFinite(bytes) || bytes <= 0) return 'File'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${Math.round((bytes / 1024 ** index) * 10) / 10} ${units[index]}`
}

export default function SowLibrary({ level }: ModuleProps) {
  const config = moduleConfig[level]
  const [files, setFiles] = useState<ModuleFile[]>([])
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'title'>('newest')
  const [isLoading, setIsLoading] = useState(false)
  const [isPreview, setIsPreview] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [error, setError] = useState('')
  const [uploadFieldErrors, setUploadFieldErrors] = useState<Record<string, string>>({})
  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [fileToUpload, setFileToUpload] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [uploadTopic, setUploadTopic] = useState('')
  const [folderLink, setFolderLink] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [pendingAction, setPendingAction] = useState<{ kind: 'archive' | 'delete'; file: ModuleFile } | null>(null)
  const [isActing, setIsActing] = useState(false)

  async function loadModules(nextStatus: typeof statusFilter = statusFilter) {
    if (!localStorage.getItem('token')) { setIsPreview(true); return }
    setIsPreview(false); setIsLoading(true); setError('')
    try {
      const [filesResponse, memberResponse] = await Promise.all([api.get<{ files?: ModuleFile[] }>(`${config.endpoint}/list-files`, { params: { status: nextStatus } }), api.get<{ role: string }>('/auth/me')])
      setFiles(filesResponse.data.files ?? [])
      setIsAdmin(memberResponse.data.role.toLowerCase() === 'admin')
    } catch { setError('The module library could not be reached right now.') } finally { setIsLoading(false) }
  }

  useEffect(() => { void loadModules(statusFilter) }, [statusFilter])

  const topics = useMemo(() => Array.from(new Set(files.map((file) => details(file).topic))).sort(), [files])
  const visibleFiles = useMemo(() => files.filter((file) => {
    const item = details(file); const term = query.trim().toLowerCase()
    return (topic === 'all' || item.topic === topic) && (!term || `${item.title} ${item.topic} ${file.name}`.toLowerCase().includes(term))
  }).sort((first, second) => sortOrder === 'title' ? details(first).title.localeCompare(details(second).title) : (sortOrder === 'newest' ? 1 : -1) * (new Date(second.createdTime ?? 0).valueOf() - new Date(first.createdTime ?? 0).valueOf())), [files, query, sortOrder, topic])

  function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null
    setFileToUpload(selected)
    const fileError = selected ? validateUploadFile(selected) : 'Choose a file to upload.'
    setUploadFieldErrors((current) => ({ ...current, file: fileError }))
    if (selected && !fileError && !title) setTitle(selected.name.replace(/\.[^.]+$/, ''))
  }

  function closeUpload() { setIsUploadOpen(false); setFileToUpload(null); setTitle(''); setUploadTopic(''); setFolderLink(''); setError(''); setUploadFieldErrors({}) }

  async function uploadModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const errors = {
      file: fileToUpload ? validateUploadFile(fileToUpload) : 'Choose a file to upload.',
      title: validateTitle(title),
      topic: validateTopic(uploadTopic),
      folderId: validateDriveFolder(folderLink),
    }
    setUploadFieldErrors(errors)
    if (Object.values(errors).some(Boolean) || !fileToUpload) return
    setIsUploading(true); setError('')
    const data = new FormData(); data.append('file', fileToUpload); data.append('title', title.trim()); data.append('category', uploadTopic.trim()); data.append('folder_id', extractDriveFolderId(folderLink)); data.append('make_public', 'true')
    try { await api.post(`${config.endpoint}/upload`, data); closeUpload(); setStatusFilter('active'); await loadModules('active') } catch (uploadError) { setError(apiErrorMessage(uploadError, 'Upload failed. Check the Google Drive connection and folder ID.')) } finally { setIsUploading(false) }
  }

  async function changeFileStatus(file: ModuleFile, nextStatus: 'active' | 'archived') {
    if (nextStatus === 'archived') {
      setPendingAction({ kind: 'archive', file })
      return
    }
    try {
      await api.patch(`${config.endpoint}/restore-file/${encodeURIComponent(file.id)}`)
      await loadModules()
    } catch (statusError) {
      setError(apiErrorMessage(statusError, 'The module could not be restored.'))
    }
  }

  function permanentlyDelete(file: ModuleFile) {
    setPendingAction({ kind: 'delete', file })
  }

  async function confirmPendingAction() {
    if (!pendingAction || isActing) return
    const { kind, file } = pendingAction
    setIsActing(true)
    try {
      if (kind === 'archive') {
        await api.patch(`${config.endpoint}/archive-file/${encodeURIComponent(file.id)}`)
      } else {
        await api.delete(`${config.endpoint}/delete-file/${encodeURIComponent(file.id)}`)
      }
      await loadModules()
    } catch (actionError) {
      setError(apiErrorMessage(actionError,
        kind === 'archive'
          ? 'The module could not be archived.'
          : 'The module could not be permanently deleted.'))
    } finally {
      setIsActing(false)
      setPendingAction(null)
    }
  }

  const hasFilters = Boolean(query) || topic !== 'all' || statusFilter !== 'active' || sortOrder !== 'newest'
  const clearFilters = () => { setQuery(''); setTopic('all'); setStatusFilter('active'); setSortOrder('newest') }

  return (
    <PortalShell activeItem="school-of-workers" workspaceLabel={config.shortTitle}>
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <Link href="/features/school-of-workers" className={`inline-flex items-center gap-2 text-sm font-bold ${config.color}`}><FaArrowLeft className="h-3 w-3" /> School of Workers</Link>
        <section className="mt-7 border-b border-[#cfd7cb] pb-8"><div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end"><div><p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">TRAINING PATHWAY</p><div className="mt-3 flex items-center gap-4"><span className={`grid h-12 w-12 place-items-center text-white ${config.accent}`}><FaGraduationCap className="h-5 w-5" /></span><div><h1 className="text-3xl font-black text-[#17281a] sm:text-4xl">{config.title}</h1><p className="mt-2 max-w-xl text-sm leading-6 text-[#5f6d5c]">{config.subtitle}</p></div></div></div>{isAdmin && <div className="flex flex-wrap gap-3"><button type="button" onClick={() => setIsImportOpen(true)} className="inline-flex h-11 items-center gap-3 border border-[#9aa8a0] px-5 text-sm font-bold tracking-[0.1em] text-[#435340] hover:bg-[#edf2ea]"><FaDownload className="h-3.5 w-3.5" /> IMPORT FROM DRIVE</button><button type="button" onClick={() => setIsUploadOpen(true)} className={`inline-flex h-11 items-center gap-3 px-5 text-sm font-bold tracking-[0.1em] text-white ${config.accent}`}><FaPlus className="h-3.5 w-3.5" /> ADD MODULE</button></div>}</div></section>
        <section className="border-b border-[#cfd7cb] py-6"><div className="mb-6 grid gap-px border border-[#d6ded3] bg-[#d6ded3] sm:grid-cols-3"><div className="bg-[#fdfdf9] px-4 py-3"><p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">MODULE FILES</p><p className="mt-1 text-xl font-black text-[#1f3421]">{isLoading ? '—' : files.length}</p></div><div className="bg-[#fdfdf9] px-4 py-3"><p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">TOPICS</p><p className="mt-1 text-xl font-black text-[#1f3421]">{isLoading ? '—' : topics.length}</p></div><div className={`${config.soft} px-4 py-3`}><p className="text-xs font-black tracking-[0.12em] text-[#637863]">ACCESS</p><p className={`mt-1 text-sm font-black ${config.color}`}>{isPreview ? 'Preview ready' : 'Connected'}</p></div></div><div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_11rem_9rem_9rem]"><label className="relative block"><span className="sr-only">Search modules</span><FaMagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738371]" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search module titles or topics" className="h-12 w-full border border-[#cbd4c8] bg-white pl-11 pr-4 text-sm outline-none focus:border-[#2c6138] focus:ring-2 focus:ring-[#2c6138]/15" /></label><label className="relative"><span className="sr-only">Filter topic</span><FaFilter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#738371]" /><select value={topic} onChange={(event) => setTopic(event.target.value)} className="h-12 w-full appearance-none border border-[#cbd4c8] bg-white pl-9 pr-3 text-sm font-semibold outline-none"><option value="all">All topics</option>{topics.map((item) => <option key={item}>{item}</option>)}</select></label><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="h-12 w-full border border-[#cbd4c8] bg-white px-3 text-sm font-semibold outline-none"><option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option></select><select value={sortOrder} onChange={(event) => setSortOrder(event.target.value as typeof sortOrder)} className="h-12 w-full border border-[#cbd4c8] bg-white px-3 text-sm font-semibold outline-none"><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A-Z</option></select></div><div className="mt-4 flex justify-between gap-3 text-sm text-[#6b7869]"><p>{isLoading ? 'Loading modules...' : `${visibleFiles.length} ${visibleFiles.length === 1 ? 'module' : 'modules'} shown`}</p>{hasFilters && <button type="button" onClick={clearFilters} className={`font-bold ${config.color}`}>Clear filters</button>}</div></section>
        {error && <p className="mt-6 border border-[#d99a78] bg-[#fff4ed] px-4 py-3 text-sm text-[#843b25]">{error}</p>}
        <section className="mt-6">{isLoading && <div className="grid divide-y divide-[#dfe4dc] border border-[#d4dbd1] bg-white">{[1,2,3].map((item) => <div key={item} className="h-20 animate-pulse bg-[#f8faf6]" />)}</div>}{!isLoading && !error && visibleFiles.length === 0 && <div className="grid min-h-72 place-items-center border border-dashed border-[#bdc8b9] bg-[#fdfdf9] px-6 text-center"><div><span className={`mx-auto grid h-12 w-12 place-items-center text-white ${config.accent}`}><FaBookOpen className="h-5 w-5" /></span><h2 className="mt-5 text-xl font-black text-[#1e3020]">{isPreview ? `${config.shortTitle} is ready for your training` : 'No modules found'}</h2><p className="mt-2 max-w-md text-sm leading-6 text-[#657363]">{isPreview ? 'Sign in with a member account to load the live module materials.' : 'Try another topic or clear the search field.'}</p></div></div>}{!isLoading && visibleFiles.length > 0 && <div className="divide-y divide-[#dfe4dc] border border-[#d4dbd1] bg-[#fdfdf9]">{visibleFiles.map((file) => { const item = details(file); return <article key={file.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:px-6"><span className={`grid h-11 w-11 shrink-0 place-items-center ${config.soft} ${config.color}`}><FaFileLines className="h-5 w-5" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-base font-black text-[#203222]">{item.title}</h2><span className="border border-[#d9e2d6] bg-[#eef3ec] px-2 py-0.5 text-xs font-bold text-[#557052]">{item.topic}</span>{file.status === 'archived' && <span className="border border-[#d9b58c] bg-[#fff2df] px-2 py-0.5 text-xs font-bold text-[#825a22]">Archived</span>}</div><p className="mt-1 text-sm text-[#70806d]">{file.name} · {formatSize(file.size)} · {formatDate(file.createdTime)}{file.driveAccount ? ` | Drive: ${file.driveAccount}` : ''}</p></div><div className="flex shrink-0 items-center gap-2">{file.webViewLink ? <a href={file.webViewLink} target="_blank" rel="noreferrer" className={`inline-flex h-10 items-center gap-2 border border-[#9aa8a0] px-4 text-sm font-bold ${config.color}`}><FaFolderOpen className="h-3.5 w-3.5" /> Open <FaArrowUpRightFromSquare className="h-3 w-3" /></a> : <span className="text-sm font-semibold text-[#879286]">Unavailable</span>}{isAdmin && (file.status === 'archived' ? <button type="button" onClick={() => void changeFileStatus(file, 'active')} className="inline-flex h-10 items-center gap-2 border border-[#9aab97] px-3 text-xs font-bold text-[#41643f] hover:bg-[#edf2ea]"><FaRotateLeft className="h-3.5 w-3.5" /> Restore</button> : <button type="button" onClick={() => void changeFileStatus(file, 'archived')} className="inline-flex h-10 items-center gap-2 border border-[#d5a28f] px-3 text-xs font-bold text-[#9b4b35] hover:bg-[#fff1ea]"><FaBoxArchive className="h-3.5 w-3.5" /> Archive</button>)}{isAdmin && <button type="button" onClick={() => void permanentlyDelete(file)} className="inline-flex h-10 items-center gap-2 border border-[#d99a78] px-3 text-xs font-bold text-[#9b4b35] hover:bg-[#fff1ea]" aria-label={`Permanently delete ${item.title}`} title="Permanently delete from Drive"><FaTrash className="h-3.5 w-3.5" /> Delete</button>}</div></article> })}</div>}</section>
      </div>
      {isUploadOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-[#102114]/55 p-5" role="dialog" aria-modal="true"><form onSubmit={uploadModule} noValidate className="w-full max-w-xl bg-[#fdfdf9] shadow-2xl"><div className="flex items-center justify-between border-b border-[#d9dfd5] px-6 py-5"><div><p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">ADMIN UPLOAD</p><h2 className="mt-1 text-xl font-black text-[#1e3020]">Add {config.shortTitle} module</h2></div><button type="button" onClick={closeUpload} className="grid h-9 w-9 place-items-center" aria-label="Close upload dialog"><FaXmark className="h-5 w-5" /></button></div><div className="space-y-5 px-6 py-6"><label className="grid min-h-28 cursor-pointer place-items-center border border-dashed border-[#aebaaa] bg-[#f8faf6] px-4 text-center"><input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.csv,.png,.jpg,.jpeg,.gif,.webp,.mp3,.mp4,.zip" className="sr-only" onChange={selectFile} /><FaFileArrowUp className={`h-5 w-5 ${config.color}`} /><span className="mt-2 text-sm font-bold text-[#345136]">{fileToUpload ? fileToUpload.name : 'Choose a module file'}</span><span className="mt-1 text-xs text-[#738371]">PDF, document, image, audio, video or ZIP, up to 25 MB</span></label><FieldError message={uploadFieldErrors.file} /><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-bold text-[#304532]">Title<input value={title} maxLength={200} onChange={(event) => { setTitle(event.target.value); setUploadFieldErrors((current) => ({ ...current, title: '' })) }} className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal" required /><FieldError message={uploadFieldErrors.title} /></label><label className="text-sm font-bold text-[#304532]">Topic<input value={uploadTopic} maxLength={80} onChange={(event) => { setUploadTopic(event.target.value); setUploadFieldErrors((current) => ({ ...current, topic: '' })) }} className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal" required /><FieldError message={uploadFieldErrors.topic} /></label></div><DriveConnectButton library={config.library} returnPath={config.returnPath} /><label className="text-sm font-bold text-[#304532]">Google Drive folder link or ID<input value={folderLink} maxLength={500} onChange={(event) => { setFolderLink(event.target.value); setUploadFieldErrors((current) => ({ ...current, folderId: '' })) }} placeholder="https://drive.google.com/drive/folders/..." className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal" required /><FieldError message={uploadFieldErrors.folderId} /></label></div><div className="flex justify-end gap-3 border-t border-[#d9dfd5] px-6 py-5"><button type="button" onClick={closeUpload} className="h-10 px-4 text-sm font-bold text-[#536451]">Cancel</button><button type="submit" disabled={isUploading} className={`inline-flex h-10 items-center gap-2 px-4 text-sm font-bold text-white disabled:opacity-60 ${config.accent}`}><FaFileArrowUp className="h-3.5 w-3.5" />{isUploading ? 'Uploading...' : 'Upload module'}</button></div></form></div>}

      <ImportDialog
        open={isImportOpen}
        mode="drive"
        library={config.library}
        returnPath={config.returnPath}
        onClose={() => setIsImportOpen(false)}
        onImported={() => { void loadModules() }}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.kind === 'delete' ? `Permanently delete ${config.shortTitle} module` : `Archive ${config.shortTitle} module`}
        message={pendingAction
          ? pendingAction.kind === 'delete'
            ? `Permanently delete "${details(pendingAction.file).title}"? This removes the file from Google Drive and the library. This cannot be undone.`
            : `Archive "${details(pendingAction.file).title}"? It will be hidden from the ${config.shortTitle} library. You can restore it later from the Archived view.`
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
