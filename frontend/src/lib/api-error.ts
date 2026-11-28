import type { AxiosError } from 'axios'

type ErrorBody = {
  detail?: string
  message?: string
  error?: string
}

/** Shows the backend's real reason instead of hiding it behind a generic message. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  const axiosError = error as AxiosError<ErrorBody>
  const body = axiosError?.response?.data
  const reason = body?.detail || body?.message || body?.error
  if (reason) return reason
  if (axiosError?.response) return `${fallback} (server returned ${axiosError.response.status})`
  return axiosError?.message ? `${fallback} ${axiosError.message}` : fallback
}
