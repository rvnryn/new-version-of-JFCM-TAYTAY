'use client'

import Link from 'next/link'
import { FormEvent, useEffect, useMemo, useState } from 'react'
import {
  FaArrowLeft,
  FaArrowUpRightFromSquare,
  FaBoxArchive,
  FaCirclePlay,
  FaDownload,
  FaFilter,
  FaMagnifyingGlass,
  FaPlus,
  FaRotateLeft,
  FaTrash,
  FaVideo,
  FaXmark,
} from 'react-icons/fa6'

import ConfirmDialog from '../../../../components/confirm-dialog'
import FieldError from '../../../../components/field-error'
import ImportDialog from '../../../../components/import-dialog'
import PortalShell from '../../../../components/portal-shell'
import api from '../../../../lib/api'
import { apiErrorMessage } from '../../../../lib/api-error'
import {
  validateDescription,
  validateTitle,
  validateTopic,
  validateYouTubeLink,
} from '../../../../lib/validation'

type TalkVideo = {
  id: number
  title: string
  videoType: string
  youtubeVideoId: string
  youtubeLink: string
  thumbnailUrl?: string
  topic: string
  customTopic?: string
  description?: string
  uploadedBy?: string
  uploadedAt: string
  views?: number
  status?: string
  embedUrl?: string
}

type TalkListResponse = {
  success: boolean
  count: number
  videos: TalkVideo[]
}

type ValidationResult = {
  valid: boolean
  videoId?: string | null
  thumbnailUrl?: string | null
}

const TOPIC_OPTIONS = ['Faith', 'Worship', 'Leadership', 'Family', 'Youth', 'Other']

function formatDate(value?: string) {
  if (!value) return 'No date available'
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? 'No date available'
    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

function displayTopic(video: TalkVideo) {
  return video.customTopic?.trim() || video.topic || 'General'
}

export default function JfcmTalksPage() {
  const [videos, setVideos] = useState<TalkVideo[]>([])
  const [query, setQuery] = useState('')
  const [topic, setTopic] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'active' | 'archived' | 'all'>('active')
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest')
  const [isLoading, setIsLoading] = useState(false)
  const [isPreview, setIsPreview] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)

  const [isUploadOpen, setIsUploadOpen] = useState(false)
  const [isImportOpen, setIsImportOpen] = useState(false)
  const [uploadLink, setUploadLink] = useState('')
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadTopic, setUploadTopic] = useState('')
  const [customTopic, setCustomTopic] = useState('')
  const [description, setDescription] = useState('')
  const [validation, setValidation] = useState<ValidationResult | null>(null)
  const [isChecking, setIsChecking] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  const [uploadFieldErrors, setUploadFieldErrors] = useState<Record<string, string>>({})
  const [pendingAction, setPendingAction] = useState<{ kind: 'archive' | 'delete'; video: TalkVideo } | null>(null)
  const [isActing, setIsActing] = useState(false)

  const [activeVideo, setActiveVideo] = useState<TalkVideo | null>(null)

  async function loadVideos(nextStatus: typeof statusFilter = statusFilter) {
    if (!localStorage.getItem('token')) {
      setIsPreview(true)
      return
    }

    setIsPreview(false)
    setIsLoading(true)
    setLoadError('')
    try {
      const [talksResponse, memberResponse] = await Promise.all([
        api.get<TalkListResponse>('/api/jfcm-talks/videos', {
          params: { limit: 200, status: nextStatus },
        }),
        api.get<{ role: string }>('/auth/me'),
      ])
      setVideos(talksResponse.data.videos ?? [])
      setIsAdmin(memberResponse.data.role.toLowerCase() === 'admin')
    } catch {
      setLoadError('The JFCM Talks library could not be reached right now.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadVideos(statusFilter)
  }, [statusFilter])

  const topics = useMemo(
    () => Array.from(new Set(videos.map(displayTopic))).sort(),
    [videos]
  )

  const filteredVideos = useMemo(() => {
    const searchTerm = query.trim().toLowerCase()
    return videos
      .filter((video) => {
        const matchesTopic = topic === 'all' || displayTopic(video) === topic
        const matchesSearch =
          !searchTerm ||
          `${video.title} ${displayTopic(video)} ${video.description ?? ''}`
            .toLowerCase()
            .includes(searchTerm)
        return matchesTopic && matchesSearch
      })
      .sort((first, second) => {
        const difference = new Date(second.uploadedAt).valueOf() - new Date(first.uploadedAt).valueOf()
        return sortOrder === 'newest' ? difference : -difference
      })
  }, [videos, query, topic, sortOrder])

  function resetUpload() {
    setIsUploadOpen(false)
    setUploadLink('')
    setUploadTitle('')
    setUploadTopic('')
    setCustomTopic('')
    setDescription('')
    setValidation(null)
    setUploadError('')
    setUploadFieldErrors({})
  }

  async function checkLink() {
    const linkError = validateYouTubeLink(uploadLink)
    setUploadFieldErrors((current) => ({ ...current, youtubeLink: linkError }))
    if (linkError) return
    setIsChecking(true)
    setUploadError('')
    try {
      const response = await api.post<ValidationResult>('/api/jfcm-talks/validate-youtube', {
        youtubeLink: uploadLink.trim(),
      })
      setValidation(response.data)
      if (!response.data.valid) setUploadError('That does not look like a valid YouTube link.')
    } catch {
      setUploadError('The link could not be checked. You can still try to upload it.')
    } finally {
      setIsChecking(false)
    }
  }

  async function uploadTalk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const resolvedTopic = uploadTopic === 'Other' ? customTopic.trim() : uploadTopic
    const errors = {
      youtubeLink: validateYouTubeLink(uploadLink),
      title: validateTitle(uploadTitle),
      topic: uploadTopic ? '' : 'Select a topic.',
      customTopic: uploadTopic === 'Other' ? validateTopic(customTopic) : '',
      description: validateDescription(description),
    }
    setUploadFieldErrors(errors)
    if (Object.values(errors).some(Boolean)) return

    setIsUploading(true)
    setUploadError('')
    try {
      await api.post('/api/jfcm-talks/upload/youtube', {
        title: uploadTitle.trim(),
        youtubeLink: uploadLink.trim(),
        topic: uploadTopic === 'Other' ? 'Other' : uploadTopic,
        customTopic: uploadTopic === 'Other' ? resolvedTopic : null,
        description: description.trim() || null,
      })
      resetUpload()
      setStatusFilter('active')
      await loadVideos('active')
    } catch (error: any) {
      const detail = error?.response?.data?.detail
      setUploadError(
        typeof detail === 'string'
          ? detail
          : 'The upload did not complete. Check the video link and try again.'
      )
    } finally {
      setIsUploading(false)
    }
  }

  function archiveTalk(video: TalkVideo) {
    setPendingAction({ kind: 'archive', video })
  }

  async function restoreTalk(video: TalkVideo) {
    try {
      await api.patch(`/api/jfcm-talks/videos/${video.id}/restore`)
      await loadVideos()
    } catch (error) {
      setLoadError(apiErrorMessage(error, 'The talk could not be restored.'))
    }
  }

  function permanentlyDeleteTalk(video: TalkVideo) {
    setPendingAction({ kind: 'delete', video })
  }

  async function confirmPendingAction() {
    if (!pendingAction || isActing) return
    const { kind, video } = pendingAction
    setIsActing(true)
    try {
      if (kind === 'archive') {
        await api.delete(`/api/jfcm-talks/videos/${video.id}`)
      } else {
        await api.delete(`/api/jfcm-talks/videos/${video.id}/permanent`)
      }
      await loadVideos()
      if (activeVideo?.id === video.id) setActiveVideo(null)
    } catch (error) {
      setLoadError(apiErrorMessage(error,
        kind === 'archive'
          ? 'The talk could not be archived.'
          : 'The talk could not be permanently deleted.'))
    } finally {
      setIsActing(false)
      setPendingAction(null)
    }
  }

  const showEmptyState = !isLoading && !loadError && filteredVideos.length === 0

  return (
    <PortalShell activeItem="resource-library" workspaceLabel="JFCM Talks">
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <Link
          href="/features/resource-library"
          className="inline-flex items-center gap-2 text-sm font-bold text-[#245d34] hover:underline"
        >
          <FaArrowLeft className="h-3 w-3" /> Resource library
        </Link>

        <div className="mt-7 flex flex-col gap-5 border-b border-[#cfd7cb] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">WATCH &amp; LEARN</p>
            <h1 className="mt-2 text-4xl font-black text-[#17281a] sm:text-5xl">JFCM Talks</h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5f6d5c]">
              Video resources for coaching, mentoring, and sharing the ministry journey together.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex h-10 items-center gap-2 border border-[#d4dbd1] bg-[#fdfdf9] px-4 text-sm font-bold text-[#52614f]">
              <FaVideo className="h-4 w-4" /> Video library
            </span>
            {isAdmin && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => setIsImportOpen(true)}
                  className="inline-flex h-10 items-center gap-3 border border-[#28776f] px-5 text-sm font-bold tracking-[0.1em] text-[#1d5c56] hover:bg-[#edf4f2]"
                >
                  <FaDownload className="h-3.5 w-3.5" /> IMPORT TALKS
                </button>
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(true)}
                  className="inline-flex h-10 items-center gap-3 bg-[#28776f] px-5 text-sm font-bold tracking-[0.1em] text-white hover:bg-[#1d5c56]"
                >
                  <FaPlus className="h-3.5 w-3.5" /> ADD TALK
                </button>
              </div>
            )}
          </div>
        </div>

        <section className="border-b border-[#cfd7cb] py-6">
          <div className="mb-6 grid gap-px border border-[#d6ded3] bg-[#d6ded3] sm:grid-cols-3">
            <div className="bg-[#fdfdf9] px-4 py-3">
              <p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">TALKS</p>
              <p className="mt-1 text-xl font-black text-[#1f3421]">{isLoading ? '—' : videos.length}</p>
            </div>
            <div className="bg-[#fdfdf9] px-4 py-3">
              <p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">TOPICS</p>
              <p className="mt-1 text-xl font-black text-[#1f3421]">{isLoading ? '—' : topics.length}</p>
            </div>
            <div className="bg-[#edf4eb] px-4 py-3">
              <p className="text-xs font-black tracking-[0.12em] text-[#637863]">LIBRARY STATUS</p>
              <p className="mt-1 text-sm font-black text-[#2d5934]">{isPreview ? 'Preview ready' : 'Connected'}</p>
            </div>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_11rem_9rem_9rem]">
            <label className="relative block">
              <span className="sr-only">Search talks</span>
              <FaMagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738371]" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by title, topic, or description"
                className="h-12 w-full border border-[#cbd4c8] bg-white pl-11 pr-4 text-sm text-[#1e3020] outline-none placeholder:text-[#8b9688] focus:border-[#28776f] focus:ring-2 focus:ring-[#28776f]/15"
              />
            </label>
            <label className="relative block">
              <span className="sr-only">Filter by topic</span>
              <FaFilter className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#738371]" />
              <select
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                className="h-12 w-full appearance-none border border-[#cbd4c8] bg-white pl-9 pr-3 text-sm font-semibold text-[#304532] outline-none focus:border-[#28776f]"
              >
                <option value="all">All topics</option>
                {topics.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              className="h-12 w-full border border-[#cbd4c8] bg-white px-3 text-sm font-semibold text-[#304532] outline-none focus:border-[#28776f]"
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
              <option value="all">All</option>
            </select>
            <select
              value={sortOrder}
              onChange={(event) => setSortOrder(event.target.value as typeof sortOrder)}
              className="h-12 w-full border border-[#cbd4c8] bg-white px-3 text-sm font-semibold text-[#304532] outline-none focus:border-[#28776f]"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-[#6b7869]">
            <p>{isLoading ? 'Loading talks...' : `${filteredVideos.length} ${filteredVideos.length === 1 ? 'talk' : 'talks'} shown`}</p>
            <div className="flex items-center gap-3">
              {(query || topic !== 'all' || statusFilter !== 'active') && (
                <button
                  type="button"
                  onClick={() => { setQuery(''); setTopic('all'); setStatusFilter('active') }}
                  className="font-bold text-[#245d34] hover:underline"
                >
                  Clear filters
                </button>
              )}
              {isPreview && (
                <p className="border border-[#d7c18c] bg-[#fff9e9] px-3 py-1 text-xs font-bold text-[#705e25]">PREVIEW MODE</p>
              )}
            </div>
          </div>
        </section>

        {loadError && (
          <div className="mt-6 border border-[#d99a78] bg-[#fff4ed] px-4 py-3 text-sm text-[#843b25]" role="alert">
            {loadError}
          </div>
        )}

        <section className="mt-8" aria-live="polite">
          {isLoading && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div key={item} className="h-72 animate-pulse border border-[#d4dbd1] bg-[#f8faf6]" />
              ))}
            </div>
          )}

          {showEmptyState && (
            <div className="grid min-h-64 place-items-center border border-dashed border-[#bdc8b9] bg-[#fdfdf9] px-6 text-center">
              <div>
                <span className="mx-auto grid h-12 w-12 place-items-center bg-[#28776f] text-white">
                  <FaCirclePlay className="h-5 w-5" />
                </span>
                <h2 className="mt-5 text-xl font-black text-[#1e3020]">
                  {isPreview ? 'JFCM Talks are ready for your library' : 'No talks found'}
                </h2>
                <p className="mt-2 max-w-md text-sm leading-6 text-[#657363]">
                  {isPreview
                    ? 'Sign in with a member account to load the live YouTube video library.'
                    : 'Try another topic or clear the search field.'}
                </p>
              </div>
            </div>
          )}

          {!isLoading && filteredVideos.length > 0 && (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredVideos.map((video) => (
                <article key={video.id} className="flex flex-col border border-[#d4dbd1] bg-[#fdfdf9]">
                  <button
                    type="button"
                    onClick={() => setActiveVideo(video)}
                    className="group relative block aspect-video w-full overflow-hidden bg-[#17281a] text-left"
                    aria-label={`Play ${video.title}`}
                  >
                    {video.thumbnailUrl ? (
                      <img
                        src={video.thumbnailUrl}
                        alt=""
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-white/70"><FaVideo className="h-10 w-10" /></span>
                    )}
                    <span className="absolute inset-0 grid place-items-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100">
                      <span className="grid h-14 w-14 place-items-center rounded-full bg-white/95 text-[#28776f]">
                        <FaCirclePlay className="h-7 w-7" />
                      </span>
                    </span>
                  </button>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center gap-2">
                      <span className="border border-[#d9e2d6] bg-[#eef3ec] px-2 py-0.5 text-xs font-bold text-[#557052]">
                        {displayTopic(video)}
                      </span>
                      {video.status === 'inactive' && (
                        <span className="border border-[#d9b58c] bg-[#fff2df] px-2 py-0.5 text-xs font-bold text-[#825a22]">
                          Archived
                        </span>
                      )}
                      <span className="text-xs text-[#879286]">{formatDate(video.uploadedAt)}</span>
                    </div>
                    <h2 className="mt-3 text-base font-black leading-6 text-[#203222]">{video.title}</h2>
                    {video.description && (
                      <p className="mt-2 line-clamp-2 text-sm leading-6 text-[#70806d]">{video.description}</p>
                    )}
                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#e2e7de] pt-4">
                      <button
                        type="button"
                        onClick={() => setActiveVideo(video)}
                        className="inline-flex items-center gap-2 text-sm font-bold text-[#245d34] hover:underline"
                      >
                        <FaCirclePlay className="h-4 w-4" /> Watch talk
                      </button>
                      <div className="flex items-center gap-3">
                        <a
                          href={video.youtubeLink}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#52614f] hover:text-[#245d34]"
                          aria-label="Open on YouTube"
                          title="Open on YouTube"
                        >
                          <FaArrowUpRightFromSquare className="h-4 w-4" />
                        </a>
                        {isAdmin && (video.status === 'inactive' ? (
                          <button
                            type="button"
                            onClick={() => void restoreTalk(video)}
                            className="text-[#41643f] hover:text-[#2d5934]"
                            aria-label={`Restore ${video.title}`}
                            title="Restore talk"
                          >
                            <FaRotateLeft className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void archiveTalk(video)}
                            className="text-[#a85841] hover:text-[#843b25]"
                            aria-label={`Archive ${video.title}`}
                            title="Archive talk"
                          >
                            <FaBoxArchive className="h-4 w-4" />
                          </button>
                        ))}
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => void permanentlyDeleteTalk(video)}
                            className="text-[#a85841] hover:text-[#843b25]"
                            aria-label={`Permanently delete ${video.title}`}
                            title="Permanently delete from library"
                          >
                            <FaTrash className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {activeVideo && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#102114]/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="talk-player-title"
          onClick={() => setActiveVideo(null)}
        >
          <div className="w-full max-w-4xl bg-[#0d1710] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs font-black tracking-[0.16em] text-[#8fb694]">NOW PLAYING</p>
                <h2 id="talk-player-title" className="truncate text-lg font-black text-white">{activeVideo.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="grid h-9 w-9 shrink-0 place-items-center text-white/70 hover:bg-white/10 hover:text-white"
                aria-label="Close video"
              >
                <FaXmark className="h-5 w-5" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={activeVideo.embedUrl ?? `https://www.youtube.com/embed/${activeVideo.youtubeVideoId}`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
            {activeVideo.description && (
              <p className="px-5 py-4 text-sm leading-6 text-white/70">{activeVideo.description}</p>
            )}
          </div>
        </div>
      )}

      {isUploadOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#102114]/55 p-5" role="dialog" aria-modal="true" aria-labelledby="upload-talk-title">
          <form onSubmit={uploadTalk} noValidate className="max-h-[90vh] w-full max-w-xl overflow-y-auto bg-[#fdfdf9] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#d9dfd5] px-6 py-5">
              <div>
                <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">ADMIN UPLOAD</p>
                <h2 id="upload-talk-title" className="mt-1 text-xl font-black text-[#1e3020]">Add a JFCM Talk</h2>
              </div>
              <button type="button" onClick={resetUpload} className="grid h-9 w-9 place-items-center text-[#536451] hover:bg-[#edf2ea]" aria-label="Close upload dialog">
                <FaXmark className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 px-6 py-6">
              <label className="block text-sm font-bold text-[#304532]">
                YouTube link
                <div className="mt-2 flex gap-2">
                  <input
                    value={uploadLink}
                    maxLength={500}
                    onChange={(event) => {
                      setUploadLink(event.target.value)
                      setValidation(null)
                      setUploadFieldErrors((current) => ({ ...current, youtubeLink: '' }))
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="h-11 min-w-0 flex-1 border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => void checkLink()}
                    disabled={isChecking}
                    className="h-11 shrink-0 border border-[#28776f] px-4 text-sm font-bold text-[#28776f] hover:bg-[#eaf3f1] disabled:opacity-60"
                  >
                    {isChecking ? 'Checking...' : 'Check'}
                  </button>
                </div>
                <FieldError message={uploadFieldErrors.youtubeLink} />
              </label>

              {validation?.valid && validation.thumbnailUrl && (
                <div className="flex items-center gap-3 border border-[#bcd8cb] bg-[#f0f8f4] p-3">
                  <img src={validation.thumbnailUrl} alt="Video thumbnail" className="h-14 w-24 object-cover" />
                  <p className="text-sm font-bold text-[#2d5934]">YouTube video found. You can add it to the library.</p>
                </div>
              )}

              <label className="block text-sm font-bold text-[#304532]">
                Title
                <input
                  value={uploadTitle}
                  maxLength={200}
                  onChange={(event) => {
                    setUploadTitle(event.target.value)
                    setUploadFieldErrors((current) => ({ ...current, title: '' }))
                  }}
                  placeholder="e.g. Growing together in ministry"
                  className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]"
                  required
                />
                <FieldError message={uploadFieldErrors.title} />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-bold text-[#304532]">
                  Topic
                  <select
                    value={uploadTopic}
                    onChange={(event) => setUploadTopic(event.target.value)}
                    className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]"
                    required
                  >
                    <option value="">Select a topic</option>
                    {TOPIC_OPTIONS.map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                  <FieldError message={uploadFieldErrors.topic} />
                </label>
                {uploadTopic === 'Other' && (
                  <label className="block text-sm font-bold text-[#304532]">
                    Custom topic
                    <input
                      value={customTopic}
                      maxLength={80}
                      onChange={(event) => {
                        setCustomTopic(event.target.value)
                        setUploadFieldErrors((current) => ({ ...current, customTopic: '' }))
                      }}
                      placeholder="Enter a topic name"
                      className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]"
                      required
                    />
                    <FieldError message={uploadFieldErrors.customTopic} />
                  </label>
                )}
              </div>

              <label className="block text-sm font-bold text-[#304532]">
                Description <span className="font-normal text-[#879286]">(optional)</span>
                <textarea
                  value={description}
                  maxLength={2000}
                  onChange={(event) => {
                    setDescription(event.target.value)
                    setUploadFieldErrors((current) => ({ ...current, description: '' }))
                  }}
                  rows={3}
                  className="mt-2 w-full border border-[#cbd4c8] bg-white px-3 py-2 font-normal outline-none focus:border-[#28776f]"
                />
                <FieldError message={uploadFieldErrors.description} />
              </label>

              {uploadError && (
                <p className="border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25]" role="alert">
                  {uploadError}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-3 border-t border-[#d9dfd5] px-6 py-5">
              <button type="button" onClick={resetUpload} className="h-10 px-4 text-sm font-bold text-[#536451] hover:bg-[#edf2ea]">
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploading}
                className="inline-flex h-10 items-center gap-2 bg-[#28776f] px-5 text-sm font-bold text-white hover:bg-[#1d5c56] disabled:opacity-60"
              >
                {isUploading ? 'Uploading...' : 'ADD TALK'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ImportDialog
        open={isImportOpen}
        mode="talks"
        onClose={() => setIsImportOpen(false)}
        onImported={() => { void loadVideos() }}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.kind === 'delete' ? 'Permanently delete JFCM Talk' : 'Archive JFCM Talk'}
        message={pendingAction
          ? pendingAction.kind === 'delete'
            ? `Permanently delete "${pendingAction.video.title}" from the JFCM Talks library? This cannot be undone. The YouTube video itself will remain on YouTube and must be deleted there separately.`
            : `Archive "${pendingAction.video.title}"? It will be hidden from the library. You can restore it later from the Archived view.`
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
