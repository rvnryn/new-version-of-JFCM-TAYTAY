'use client'

import { useEffect } from 'react'
import { FaTriangleExclamation, FaXmark } from 'react-icons/fa6'

type Props = {
  open: boolean
  title: string
  message: string
  confirmLabel: string
  tone?: 'danger' | 'archive'
  busy?: boolean
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

/** Themed replacement for window.confirm(), used for archive and permanent delete. */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, busy, onCancel])

  if (!open) return null

  const danger = tone === 'danger'

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-[#102114]/60 p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-message"
        className="w-full max-w-md bg-[#fdfdf9] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#d9dfd5] px-6 py-5">
          <div className="flex items-center gap-3">
            <span className={`grid h-10 w-10 shrink-0 place-items-center ${danger ? 'bg-[#fff0e9] text-[#a63f2b]' : 'bg-[#edf4eb] text-[#2c6138]'}`}>
              <FaTriangleExclamation className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 id="confirm-dialog-title" className="text-xl font-black text-[#1e3020]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Close confirmation dialog"
            className="grid h-9 w-9 shrink-0 place-items-center text-[#536451] hover:bg-[#edf2ea] disabled:opacity-50"
          >
            <FaXmark className="h-5 w-5" />
          </button>
        </div>

        <p id="confirm-dialog-message" className="px-6 py-6 text-sm leading-6 text-[#4f604e]">{message}</p>

        <div className="flex flex-wrap justify-end gap-3 border-t border-[#d9dfd5] px-6 py-5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            autoFocus
            className="h-11 border border-[#cbd4c8] px-5 text-xs font-black tracking-[0.12em] text-[#435340] hover:bg-[#edf2ea] disabled:opacity-50"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={() => void onConfirm()}
            disabled={busy}
            className={`h-11 px-5 text-xs font-black tracking-[0.12em] text-white disabled:opacity-60 ${danger ? 'bg-[#a63f2b] hover:bg-[#8b3322]' : 'bg-[#2c6138] hover:bg-[#224d2c]'}`}
          >
            {busy ? 'WORKING...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
