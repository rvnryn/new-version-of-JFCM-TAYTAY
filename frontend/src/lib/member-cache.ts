'use client'

import { useSyncExternalStore } from 'react'

export type CachedMember = {
  id?: number | string
  full_name: string
  email: string
  role: string
  profile_picture?: string | null
}

const STORAGE_KEY = 'jfcm_member'
const listeners = new Set<() => void>()

let cached: CachedMember | null = null
let loaded = false

function ensureLoaded() {
  if (loaded || typeof window === 'undefined') return
  loaded = true
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    cached = raw ? (JSON.parse(raw) as CachedMember) : null
  } catch {
    cached = null
  }
}

export function getCachedMember(): CachedMember | null {
  ensureLoaded()
  return cached
}

export function setCachedMember(member: CachedMember | null) {
  cached = member
  loaded = true
  if (typeof window !== 'undefined') {
    try {
      if (member) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(member))
      else window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage can be unavailable (private mode); in-memory cache still works.
    }
  }
  listeners.forEach((listener) => listener())
}

export function clearCachedMember() {
  setCachedMember(null)
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

function getSnapshot() {
  return getCachedMember()
}

// Hydration must match the server output, so the server snapshot stays null.
function getServerSnapshot() {
  return null
}

export function useCachedMember(): CachedMember | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
