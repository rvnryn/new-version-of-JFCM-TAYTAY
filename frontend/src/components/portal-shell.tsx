'use client'

import { ReactNode, useEffect, useState } from 'react'
import { FaBars } from 'react-icons/fa6'

import SideNav, { SideNavMember } from './sidenav'
import api from '../lib/api'
import { clearCachedMember, setCachedMember, useCachedMember } from '../lib/member-cache'
import { useAuthStore } from '../lib/store'

const previewMember: SideNavMember = {
  full_name: 'JFCM Member',
  email: 'Preview mode',
  role: 'member',
}

type PortalShellProps = {
  activeItem: string
  workspaceLabel: string
  children: ReactNode
  member?: SideNavMember | null
}

export default function PortalShell({ activeItem, workspaceLabel, children, member }: PortalShellProps) {
  const { logout } = useAuthStore()
  const [isOpen, setIsOpen] = useState(false)
  const cachedMember = useCachedMember()

  // Use the cached profile immediately so the sidebar never flashes the default
  // member or pops the admin item in after a slow /auth/me request.
  useEffect(() => {
    if (member) {
      setCachedMember(member)
      return
    }
    if (!localStorage.getItem('token')) {
      clearCachedMember()
      return
    }
    let cancelled = false
    api.get<SideNavMember>('/auth/me')
      .then((response) => { if (!cancelled) setCachedMember(response.data) })
      .catch(() => { if (!cancelled) clearCachedMember() })
    return () => { cancelled = true }
  }, [member])

  function signOut() {
    logout()
    localStorage.removeItem('token')
    clearCachedMember()
    window.location.assign('/features/sign_in')
  }

  return (
    <main className="min-h-screen bg-[#f4f5f1] text-[#19251b]">
      <SideNav member={cachedMember ?? previewMember} activeItem={activeItem} isOpen={isOpen} onClose={() => setIsOpen(false)} onSignOut={signOut} />
      <div className="min-h-screen lg:pl-[17.25rem]">
        <header className="flex h-16 items-center border-b border-[#d9dfd5] bg-[#fdfdf9] px-5 sm:px-8 lg:px-10">
          <button type="button" onClick={() => setIsOpen(true)} className="grid h-10 w-10 place-items-center text-[#27452c] lg:hidden" aria-label="Open navigation">
            <FaBars className="h-5 w-5" aria-hidden="true" />
          </button>
          <p className="ml-auto text-sm font-semibold text-[#5a6a5b] lg:ml-0">{workspaceLabel}</p>
        </header>
        {children}
      </div>
    </main>
  )
}
