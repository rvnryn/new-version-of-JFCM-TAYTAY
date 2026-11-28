'use client'

import { useCallback, useEffect, useState } from 'react'
import { FaCircleCheck, FaLink, FaTriangleExclamation } from 'react-icons/fa6'

import api from '../lib/api'

type DriveStatus = {
  connected: boolean
  email: string | null
  configured: boolean
  hasDriveScope?: boolean
  shared?: boolean
  accountCount?: number
}

type DriveAccount = {
  id: number
  email: string
  active: boolean
  hasDriveScope: boolean
}

type DriveQuota = {
  limit: number | null
  usage: number
  email?: string
}

type Props = {
  library: 'teaching' | 'sow1' | 'sow2'
  returnPath: string
}

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const power = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${Math.round((value / 1024 ** power) * 10) / 10} ${units[power]}`
}

function quotaLabel(quota: DriveQuota) {
  if (!quota.limit || quota.limit <= 0) return `${formatBytes(quota.usage)} used`
  const percent = Math.round((quota.usage / quota.limit) * 100)
  return `${formatBytes(quota.usage)} of ${formatBytes(quota.limit)} used (${percent}%)${percent >= 85 ? ' — running low' : ''}`
}

export default function DriveConnectButton({ library, returnPath }: Props) {
  const [status, setStatus] = useState<DriveStatus | null>(null)
  const [accounts, setAccounts] = useState<DriveAccount[]>([])
  const [quota, setQuota] = useState<DriveQuota | null>(null)
  const [notice, setNotice] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  const loadStatus = useCallback(async () => {
    if (!localStorage.getItem('token')) return
    try {
      const [statusResponse, accountsResponse] = await Promise.all([
        api.get<DriveStatus>(`/gdrive/${library}/auth/status`),
        api.get<DriveAccount[]>(`/gdrive/${library}/auth/accounts`),
      ])
      setStatus(statusResponse.data)
      setAccounts(accountsResponse.data)
      if (statusResponse.data.connected) {
        try {
          const quotaResponse = await api.get<DriveQuota>(`/gdrive/${library}/auth/quota`)
          setQuota(quotaResponse.data)
        } catch {
          setQuota(null)
        }
      } else {
        setQuota(null)
      }
    } catch {
      setStatus(null)
      setAccounts([])
      setQuota(null)
    }
  }, [library])

  useEffect(() => {
    void loadStatus()

    const params = new URLSearchParams(window.location.search)
    const driveResult = params.get('drive')
    const reason = params.get('reason')
    if (driveResult === 'connected') {
      setNotice('Drive account connected and selected. New uploads will use it; files from other accounts stay visible.')
    } else if (driveResult === 'error') {
      setNotice(reason === 'scope'
        ? 'Google did not grant Drive access. Reconnect and approve the Google Drive permission.'
        : 'Google Drive connection was cancelled or failed. Please try again.')
    }
    if (driveResult || reason) {
      params.delete('drive')
      params.delete('reason')
      const remaining = params.toString()
      window.history.replaceState(
        {},
        '',
        window.location.pathname + (remaining ? `?${remaining}` : '')
      )
    }
  }, [library, loadStatus])

  async function connect() {
    setIsBusy(true)
    setNotice('')
    try {
      const response = await api.get<{ authUrl: string }>(`/gdrive/${library}/auth/start`, {
        params: { returnPath },
      })
      window.location.assign(response.data.authUrl)
    } catch {
      setNotice('Could not start Google sign-in. Check that the backend has credentials.json.')
      setIsBusy(false)
    }
  }

  async function activate(id: number) {
    setNotice('')
    try {
      await api.post(`/gdrive/${library}/auth/accounts/${id}/activate`)
      await loadStatus()
    } catch {
      setNotice('That Drive account could not be selected. Please try again.')
    }
  }

  const activeAccount = accounts.find((account) => account.active)
  const needsReconnect = Boolean(status?.connected && status.hasDriveScope === false)
  const canConnect = status?.configured !== false

  return (
    <div className="space-y-2">
      {status?.connected && activeAccount ? (
        <div className="space-y-2 border border-[#bcd8cb] bg-[#f0f8f4] px-3 py-2 text-xs text-[#2d5934]">
          <p className="flex items-center gap-2 font-bold">
            <FaCircleCheck className="h-4 w-4 shrink-0" />
            Uploading to {activeAccount.email}. Files from all connected accounts stay in the library.
          </p>
          {quota && <p className="pl-6 font-semibold text-[#486b4d]">{quotaLabel(quota)}</p>}
          {accounts.length > 1 && (
            <label className="flex items-center gap-2 pl-6 font-bold">
              Use account
              <select
                value={activeAccount.id}
                onChange={(event) => void activate(Number(event.target.value))}
                className="h-8 border border-[#a8c9b5] bg-white px-2 text-xs font-semibold text-[#2d5934]"
              >
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>{account.email}</option>
                ))}
              </select>
            </label>
          )}
        </div>
      ) : (
        needsReconnect && (
          <p className="flex items-start gap-2 border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-xs leading-5 text-[#843b25]">
            <FaTriangleExclamation className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            This connection only has email access. Reconnect and approve the Google Drive permission.
          </p>
        )
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void connect()}
          disabled={isBusy || !canConnect}
          className="inline-flex h-9 items-center gap-2 border border-[#28776f] px-3 text-xs font-bold text-[#28776f] hover:bg-[#eaf3f1] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <FaLink className="h-3.5 w-3.5" />
          {isBusy
            ? 'OPENING GOOGLE...'
            : !canConnect
              ? 'DRIVE NOT CONFIGURED'
              : accounts.length
                ? 'ADD ANOTHER DRIVE'
                : needsReconnect
                  ? 'RECONNECT WITH DRIVE ACCESS'
                  : 'CONNECT GOOGLE DRIVE'}
        </button>
        {accounts.length > 1 && (
          <span className="text-xs font-semibold text-[#70806d]">{accounts.length} accounts connected</span>
        )}
      </div>

      {notice && (
        <p className="flex items-start gap-2 text-xs leading-5 text-[#843b25]" role="status">
          <FaTriangleExclamation className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {notice}
        </p>
      )}
    </div>
  )
}
