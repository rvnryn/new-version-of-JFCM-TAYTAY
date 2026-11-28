// Shared validation rules. These mirror the backend constraints so members see
// the same error before submitting a form as the API would return.

export const LIMITS = {
  identifier: 190,
  fullName: { min: 2, max: 120 },
  username: { min: 3, max: 40 },
  email: 190,
  password: { min: 8, max: 100 },
  title: 200,
  topic: 80,
  description: 2000,
  youtubeLink: 500,
} as const

export const USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,40}$/
export const FOLDER_ID_PATTERN = /^[A-Za-z0-9_-]{10,100}$/
export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024

export const ALLOWED_FILE_EXTENSIONS = [
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'csv',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'mp3', 'mp4', 'zip',
] as const

export const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'] as const

export function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const power = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${Math.round((value / 1024 ** power) * 10) / 10} ${units[power]}`
}

export function validateIdentifier(value: string) {
  const text = value.trim()
  if (!text) return 'Enter your email address or username.'
  if (text.length > LIMITS.identifier) return 'Email/username is too long.'
  return ''
}

export function validateFullName(value: string) {
  const text = value.trim()
  if (!text) return 'Full name is required.'
  if (text.length < LIMITS.fullName.min || text.length > LIMITS.fullName.max) {
    return `Full name must be ${LIMITS.fullName.min}-${LIMITS.fullName.max} characters.`
  }
  return ''
}

export function validateUsername(value: string) {
  const text = value.trim()
  if (!text) return 'Username is required.'
  if (!USERNAME_PATTERN.test(text)) {
    return 'Username must be 3-40 characters: letters, numbers, dot, underscore or hyphen.'
  }
  return ''
}

export function validateEmail(value: string) {
  const text = value.trim()
  if (!text) return 'Email address is required.'
  if (text.length > LIMITS.email) return 'Email address is too long.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return 'Enter a valid email address.'
  return ''
}

export function validatePassword(value: string, label = 'Password') {
  if (!value) return `${label} is required.`
  if (value.length < LIMITS.password.min || value.length > LIMITS.password.max) {
    return `${label} must be ${LIMITS.password.min}-${LIMITS.password.max} characters.`
  }
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return `${label} must include a letter and a number.`
  }
  return ''
}

export function validateTitle(value: string) {
  const text = value.trim()
  if (!text) return 'Title is required.'
  if (text.length > LIMITS.title) return `Title must be ${LIMITS.title} characters or fewer.`
  return ''
}

export function validateTopic(value: string) {
  const text = value.trim()
  if (!text) return 'Topic is required.'
  if (text.length > LIMITS.topic) return `Topic must be ${LIMITS.topic} characters or fewer.`
  return ''
}

export function validateDescription(value: string) {
  return value.trim().length > LIMITS.description
    ? `Description must be ${LIMITS.description} characters or fewer.`
    : ''
}

export function validateFolderId(value: string) {
  const text = value.trim()
  if (!text) return 'Google Drive folder ID is required.'
  if (!FOLDER_ID_PATTERN.test(text)) {
    return 'Folder ID must be at least 10 characters using letters, numbers, - or _.'
  }
  return ''
}

/** Accepts a full Google Drive folder URL, a `?id=` link, or a bare folder ID. */
export function extractDriveFolderId(value: string) {
  const text = value.trim()
  const match = text.match(/(?:folders\/|[?&]id=)([A-Za-z0-9_-]{10,100})/)
  if (match?.[1]) return match[1]
  return FOLDER_ID_PATTERN.test(text) ? text : ''
}

export function validateDriveFolder(value: string) {
  const text = value.trim()
  if (!text) return 'Google Drive folder link or ID is required.'
  return extractDriveFolderId(text) ? '' : 'Enter a valid Google Drive folder link or ID.'
}

export function fileExtension(filename: string) {
  const dot = filename.lastIndexOf('.')
  return dot < 0 || dot === filename.length - 1 ? '' : filename.slice(dot + 1).toLowerCase()
}

export function validateUploadFile(file: File) {
  if (!ALLOWED_FILE_EXTENSIONS.includes(fileExtension(file.name) as typeof ALLOWED_FILE_EXTENSIONS[number])) {
    return 'Unsupported file type. Allowed: PDF, Word, PowerPoint, Excel, text, images, MP3/MP4 and ZIP.'
  }
  if (file.size > MAX_UPLOAD_BYTES) return `File must be smaller than ${formatBytes(MAX_UPLOAD_BYTES)}.`
  if (file.name.length > 200) return 'Filename is too long.'
  return ''
}

export function validateImageFile(file: File) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as typeof ALLOWED_IMAGE_TYPES[number])) {
    return 'Choose a PNG, JPEG, GIF or WebP image.'
  }
  if (file.size > MAX_AVATAR_BYTES) return 'Image must be smaller than 2 MB.'
  if (file.name.length > 200) return 'Image filename is too long.'
  return ''
}

export function youtubeVideoId(value: string) {
  if (!value || value.trim().length > LIMITS.youtubeLink) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    const host = url.hostname.toLowerCase()
    let id: string | null = null
    if (host === 'youtu.be' || host === 'www.youtu.be' || host === 'm.youtu.be') {
      id = url.pathname.split('/')[1] ?? null
    } else if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') {
        id = url.searchParams.get('v')
      } else if (/^\/(embed|shorts|live)\//.test(url.pathname)) {
        id = url.pathname.split('/')[2] ?? null
      }
    }
    return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

export function validateYouTubeLink(value: string) {
  return youtubeVideoId(value)
    ? ''
    : 'Enter a valid YouTube link (youtube.com/watch, youtu.be, embed, shorts or live).'
}
