'use client'

import { ChangeEvent, FormEvent, useEffect, useState } from 'react'
import {
  FaArrowUpRightFromSquare,
  FaCircleCheck,
  FaKey,
  FaLink,
  FaRightFromBracket,
  FaTrash,
  FaTriangleExclamation,
  FaUserGear,
} from 'react-icons/fa6'

import FieldError from '../../../components/field-error'
import PortalShell from '../../../components/portal-shell'
import api from '../../../lib/api'
import { clearCachedMember, setCachedMember } from '../../../lib/member-cache'
import { useAuthStore } from '../../../lib/store'
import {
  validateEmail,
  validateFullName,
  validateImageFile,
  validatePassword,
  validateUsername,
} from '../../../lib/validation'

type Member = {
  id: number | string
  full_name: string
  username: string
  email: string
  role: string
  is_active: boolean
  profile_picture?: string | null
  created_at?: string
}

type DriveAccount = {
  id: number
  email: string
  active: boolean
  hasDriveScope: boolean
}

// Drive accounts are portal-wide; any library path returns the same list.
const SHARED_LIBRARY = 'teaching'

function formatDate(value?: string) {
  if (!value) return 'Not available'
  const date = new Date(value)
  return Number.isNaN(date.valueOf())
    ? 'Not available'
    : date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

function initials(name?: string) {
  return (name ?? 'JF')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function message(error: unknown, fallback: string) {
  const maybe = error as { response?: { data?: { detail?: string } } }
  return maybe?.response?.data?.detail ?? fallback
}

export default function ProfilePage() {
  const { logout, setUser } = useAuthStore()
  const [member, setMember] = useState<Member | null>(null)
  const [isPreview, setIsPreview] = useState(true)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [profileNotice, setProfileNotice] = useState('')
  const [profileError, setProfileError] = useState('')
  const [profileFieldErrors, setProfileFieldErrors] = useState<Record<string, string>>({})

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isChangingPassword, setIsChangingPassword] = useState(false)
  const [passwordNotice, setPasswordNotice] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordFieldErrors, setPasswordFieldErrors] = useState<Record<string, string>>({})

  const [picture, setPicture] = useState<File | null>(null)
  const [isUploadingPicture, setIsUploadingPicture] = useState(false)
  const [pictureError, setPictureError] = useState('')

  const [driveAccounts, setDriveAccounts] = useState<DriveAccount[]>([])

  async function loadStatuses() {
    try {
      const response = await api.get<DriveAccount[]>(`/gdrive/${SHARED_LIBRARY}/auth/accounts`)
      setDriveAccounts(response.data)
    } catch {
      setDriveAccounts([])
    }
  }

  async function loadProfile() {
    if (!localStorage.getItem('token')) {
      setIsPreview(true)
      setIsLoading(false)
      return
    }
    setIsPreview(false)
    setIsLoading(true)
    setLoadError('')
    try {
      const response = await api.get<Member>('/auth/me')
      const profile = response.data
      setMember(profile)
      setFullName(profile.full_name)
      setEmail(profile.email)
      setUsername(profile.username)
      if (profile.role.toLowerCase() === 'admin') await loadStatuses()
    } catch {
      setLoadError('Your account details could not be loaded right now.')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadProfile()
  }, [])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setProfileNotice('')
    setProfileError('')
    const errors = {
      fullName: validateFullName(fullName),
      email: validateEmail(email),
      username: validateUsername(username),
    }
    setProfileFieldErrors(errors)
    if (Object.values(errors).some(Boolean)) return
    setIsSaving(true)
    try {
      const response = await api.patch<Member>('/auth/me', {
        full_name: fullName.trim(),
        email: email.trim(),
        username: username.trim(),
      })
      setMember(response.data)
      setCachedMember(response.data)
      setUser({
        id: String(response.data.id),
        email: response.data.email,
        name: response.data.full_name,
        role: response.data.role,
      })
      setProfileNotice('Your profile has been updated.')
    } catch (error) {
      setProfileError(message(error, 'The profile could not be saved. Check the details and try again.'))
    } finally {
      setIsSaving(false)
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPasswordNotice('')
    setPasswordError('')
    const errors = {
      currentPassword: currentPassword ? '' : 'Current password is required.',
      newPassword: validatePassword(newPassword, 'New password'),
      confirmPassword: confirmPassword !== newPassword ? 'The new passwords do not match.' : '',
    }
    setPasswordFieldErrors(errors)
    if (Object.values(errors).some(Boolean)) return
    if (currentPassword === newPassword) {
      setPasswordError('New password must be different from the current password.')
      return
    }
    setIsChangingPassword(true)
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
      })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      setPasswordNotice('Your password has been changed.')
    } catch (error) {
      setPasswordError(message(error, 'The password could not be changed.'))
    } finally {
      setIsChangingPassword(false)
    }
  }

  async function choosePicture(event: ChangeEvent<HTMLInputElement>) {
    setPictureError('')
    const selected = event.target.files?.[0] ?? null
    if (!selected) return
    const validationError = validateImageFile(selected)
    if (validationError) {
      setPictureError(validationError)
      return
    }
    setIsUploadingPicture(true)
    try {
      const formData = new FormData()
      formData.append('file', selected)
      const response = await api.post<{ profile_picture: string }>('/auth/profile-picture', formData)
      const updated = member ? { ...member, profile_picture: response.data.profile_picture } : null
      setMember(updated)
      if (updated) setCachedMember(updated)
      setPicture(selected)
    } catch (error) {
      setPictureError(message(error, 'The picture could not be uploaded.'))
    } finally {
      setIsUploadingPicture(false)
    }
  }

  async function removePicture() {
    setIsUploadingPicture(true)
    try {
      const response = await api.delete<{ profile_picture: string }>('/auth/profile-picture')
      const updated = member ? { ...member, profile_picture: response.data.profile_picture } : null
      setMember(updated)
      if (updated) setCachedMember(updated)
      setPicture(null)
    } catch {
      setPictureError('The picture could not be removed.')
    } finally {
      setIsUploadingPicture(false)
    }
  }

  async function activateDrive(id: number) {
    try {
      await api.post(`/gdrive/${SHARED_LIBRARY}/auth/accounts/${id}/activate`)
      await loadStatuses()
    } catch {
      setLoadError('That Google Drive account could not be selected.')
    }
  }

  async function disconnectDrive(id: number) {
    try {
      await api.delete(`/gdrive/${SHARED_LIBRARY}/auth/accounts/${id}`)
      await loadStatuses()
    } catch {
      setLoadError('The Google Drive connection could not be removed.')
    }
  }

  async function connectDrive() {
    try {
      const response = await api.get<{ authUrl: string }>(`/gdrive/${SHARED_LIBRARY}/auth/start`, {
        params: { returnPath: '/features/profile' },
      })
      window.location.assign(response.data.authUrl)
    } catch {
      setLoadError('Could not start Google sign-in for another Drive account.')
    }
  }

  function signOut() {
    logout()
    localStorage.removeItem('token')
    localStorage.removeItem('rememberedEmail')
    clearCachedMember()
    window.location.assign('/features/sign_in')
  }

  const isAdmin = member?.role.toLowerCase() === 'admin'

  return (
    <PortalShell activeItem="account" workspaceLabel="My account">
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <div className="border-b border-[#cfd7cb] pb-8">
          <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">MEMBER SETTINGS</p>
          <h1 className="mt-2 text-4xl font-black text-[#17281a] sm:text-5xl">My account</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-[#5f6d5c]">
            Manage your profile, password, photo, and connected Google Drive accounts.
          </p>
        </div>

        {isPreview && !isLoading && (
          <div className="mt-6 flex items-start gap-3 border border-[#d7c18c] bg-[#fff9e9] px-4 py-3 text-sm text-[#705e25]">
            <FaTriangleExclamation className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Sign in to view and edit your account. You are currently in preview mode.</p>
          </div>
        )}
        {loadError && (
          <div className="mt-6 border border-[#d99a78] bg-[#fff4ed] px-4 py-3 text-sm text-[#843b25]" role="alert">{loadError}</div>
        )}

        {isLoading ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="h-80 animate-pulse border border-[#d4dbd1] bg-[#f8faf6]" />
            <div className="h-80 animate-pulse border border-[#d4dbd1] bg-[#f8faf6]" />
          </div>
        ) : member ? (
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
            <section className="border border-[#d4dbd1] bg-[#fdfdf9]">
              <div className="flex items-center gap-3 border-b border-[#d9dfd5] px-6 py-5">
                <span className="grid h-10 w-10 place-items-center bg-[#d9aa3b] text-[#17281a]"><FaUserGear className="h-5 w-5" /></span>
                <div>
                  <h2 className="text-lg font-black text-[#1e3020]">Profile details</h2>
                  <p className="text-xs text-[#738371]">This information identifies you in the portal.</p>
                </div>
              </div>

              <div className="space-y-5 px-6 py-6">
                <div className="flex flex-wrap items-center gap-4 border-b border-[#e2e7de] pb-5">
                  <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#d9aa3b] text-lg font-black text-[#17281a]">
                    {member.profile_picture ? (
                      <img src={member.profile_picture} alt="Profile" className="h-full w-full object-cover" />
                    ) : initials(member.full_name)}
                  </span>
                  <div className="min-w-0">
                    <label className="inline-flex cursor-pointer items-center gap-2 border border-[#2c6138] px-4 py-2 text-xs font-bold text-[#245d34] hover:bg-[#edf4eb]">
                      {isUploadingPicture ? 'UPLOADING...' : 'CHANGE PHOTO'}
                      <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={(event) => void choosePicture(event)} />
                    </label>
                    {member.profile_picture && (
                      <button type="button" onClick={() => void removePicture()} className="ml-3 inline-flex items-center gap-1 text-xs font-bold text-[#a85841] hover:underline">
                        <FaTrash className="h-3 w-3" /> Remove
                      </button>
                    )}
                    <p className="mt-2 text-xs text-[#879286]">PNG, JPG, GIF or WebP, up to 2 MB.</p>
                  </div>
                </div>
                {pictureError && <p className="border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25]">{pictureError}</p>}

                <form onSubmit={saveProfile} noValidate className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-sm font-bold text-[#304532] sm:col-span-2">
                    Full name
                    <input value={fullName} maxLength={120} aria-invalid={Boolean(profileFieldErrors.fullName)}
                      onChange={(event) => {
                        setFullName(event.target.value)
                        setProfileFieldErrors((current) => ({ ...current, fullName: '' }))
                      }}
                      className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]" required />
                    <FieldError message={profileFieldErrors.fullName} />
                  </label>
                  <label className="block text-sm font-bold text-[#304532]">
                    Email
                    <input type="email" value={email} maxLength={190} aria-invalid={Boolean(profileFieldErrors.email)}
                      onChange={(event) => {
                        setEmail(event.target.value)
                        setProfileFieldErrors((current) => ({ ...current, email: '' }))
                      }}
                      className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]" required />
                    <FieldError message={profileFieldErrors.email} />
                  </label>
                  <label className="block text-sm font-bold text-[#304532]">
                    Username
                    <input value={username} maxLength={40} aria-invalid={Boolean(profileFieldErrors.username)}
                      onChange={(event) => {
                        setUsername(event.target.value)
                        setProfileFieldErrors((current) => ({ ...current, username: '' }))
                      }}
                      className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#2c6138]" required />
                    <FieldError message={profileFieldErrors.username} />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e7de] pt-4 sm:col-span-2">
                    <div className="text-xs text-[#70806d]">
                      <p>Role: <span className="font-bold capitalize text-[#2d5934]">{member.role}</span></p>
                      <p className="mt-1">Member since {formatDate(member.created_at)}</p>
                    </div>
                    <button type="submit" disabled={isSaving} className="inline-flex h-10 items-center gap-2 bg-[#1e512c] px-5 text-sm font-bold text-white hover:bg-[#153d20] disabled:opacity-60">
                      {isSaving ? 'SAVING...' : 'SAVE CHANGES'}
                    </button>
                  </div>
                  {profileError && <p className="border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25] sm:col-span-2" role="alert">{profileError}</p>}
                  {profileNotice && <p className="flex items-center gap-2 border border-[#bcd8cb] bg-[#f0f8f4] px-3 py-2 text-sm font-bold text-[#2d5934] sm:col-span-2"><FaCircleCheck className="h-4 w-4" /> {profileNotice}</p>}
                </form>
              </div>
            </section>

            <div className="space-y-6">
              <section className="border border-[#d4dbd1] bg-[#fdfdf9]">
                <div className="flex items-center gap-3 border-b border-[#d9dfd5] px-6 py-5">
                  <span className="grid h-10 w-10 place-items-center bg-[#28776f] text-white"><FaKey className="h-5 w-5" /></span>
                  <div>
                    <h2 className="text-lg font-black text-[#1e3020]">Change password</h2>
                    <p className="text-xs text-[#738371]">8-100 characters, including a letter and a number.</p>
                  </div>
                </div>
                <form onSubmit={changePassword} noValidate className="space-y-4 px-6 py-6">
                  <label className="block text-sm font-bold text-[#304532]">Current password
                    <input type="password" autoComplete="current-password" value={currentPassword} maxLength={100}
                      onChange={(event) => {
                        setCurrentPassword(event.target.value)
                        setPasswordFieldErrors((current) => ({ ...current, currentPassword: '' }))
                      }}
                      className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]" required />
                    <FieldError message={passwordFieldErrors.currentPassword} />
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm font-bold text-[#304532]">New password
                      <input type="password" autoComplete="new-password" value={newPassword} maxLength={100} minLength={8}
                        onChange={(event) => {
                          setNewPassword(event.target.value)
                          setPasswordFieldErrors((current) => ({ ...current, newPassword: '' }))
                        }}
                        className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]" required />
                      <FieldError message={passwordFieldErrors.newPassword} />
                    </label>
                    <label className="block text-sm font-bold text-[#304532]">Confirm password
                      <input type="password" autoComplete="new-password" value={confirmPassword} maxLength={100} minLength={8}
                        onChange={(event) => {
                          setConfirmPassword(event.target.value)
                          setPasswordFieldErrors((current) => ({ ...current, confirmPassword: '' }))
                        }}
                        className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal outline-none focus:border-[#28776f]" required />
                      <FieldError message={passwordFieldErrors.confirmPassword} />
                    </label>
                  </div>
                  {passwordError && <p className="border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25]" role="alert">{passwordError}</p>}
                  {passwordNotice && <p className="flex items-center gap-2 border border-[#bcd8cb] bg-[#f0f8f4] px-3 py-2 text-sm font-bold text-[#2d5934]"><FaCircleCheck className="h-4 w-4" /> {passwordNotice}</p>}
                  <div className="flex justify-end border-t border-[#e2e7de] pt-4">
                    <button type="submit" disabled={isChangingPassword} className="inline-flex h-10 items-center gap-2 bg-[#28776f] px-5 text-sm font-bold text-white hover:bg-[#1d5c56] disabled:opacity-60">
                      {isChangingPassword ? 'UPDATING...' : 'UPDATE PASSWORD'}
                    </button>
                  </div>
                </form>
              </section>

              <section className="border border-[#d4dbd1] bg-[#fdfdf9]">
                <div className="flex items-center gap-3 border-b border-[#d9dfd5] px-6 py-5">
                  <span className="grid h-10 w-10 place-items-center bg-[#7b5746] text-white"><FaLink className="h-5 w-5" /></span>
                  <div>
                    <h2 className="text-lg font-black text-[#1e3020]">Connected accounts</h2>
                    <p className="text-xs text-[#738371]">
                      {isAdmin
                        ? `${driveAccounts.length} Google Drive ${driveAccounts.length === 1 ? 'account' : 'accounts'} connected`
                        : 'Administrators connect Drive from the upload dialogs.'}
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-[#e2e7de] px-6">
                  {isAdmin ? (
                    <>
                      {driveAccounts.length ? driveAccounts.map((account) => (
                        <div key={account.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-black text-[#203222]">{account.email}</p>
                              {account.active && (
                                <span className="border border-[#bcd8cb] bg-[#f0f8f4] px-2 py-0.5 text-xs font-bold text-[#2d5934]">ACTIVE</span>
                              )}
                              {!account.hasDriveScope && (
                                <span className="border border-[#d99a78] bg-[#fff4ed] px-2 py-0.5 text-xs font-bold text-[#843b25]">NO DRIVE ACCESS</span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-[#70806d]">
                              {account.active
                                ? 'New uploads go to this account. Files from all accounts remain visible.'
                                : 'Select to use this account for new uploads.'}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            {!account.active && (
                              <button type="button" onClick={() => void activateDrive(account.id)} className="text-xs font-bold text-[#245d34] hover:underline">
                                Make active
                              </button>
                            )}
                            <button type="button" onClick={() => void disconnectDrive(account.id)} className="inline-flex items-center gap-1 text-xs font-bold text-[#a85841] hover:underline">
                              <FaTrash className="h-3 w-3" /> Disconnect
                            </button>
                          </div>
                        </div>
                      )) : (
                        <p className="py-5 text-sm leading-6 text-[#70806d]">No Google Drive accounts are connected yet.</p>
                      )}
                      <div className="py-4">
                        <button type="button" onClick={() => void connectDrive()} className="inline-flex h-9 items-center gap-2 border border-[#28776f] px-3 text-xs font-bold text-[#28776f] hover:bg-[#eaf3f1]">
                          <FaLink className="h-3.5 w-3.5" /> ADD ANOTHER DRIVE
                        </button>
                      </div>
                    </>
                  ) : (
                    <p className="py-5 text-sm leading-6 text-[#70806d]">Google Drive connections are managed by administrators for file uploads.</p>
                  )}
                </div>
              </section>

              <button type="button" onClick={signOut} className="flex h-11 w-full items-center justify-center gap-2 border border-[#b97f6c] text-sm font-bold text-[#843b25] hover:bg-[#fff4ed]">
                <FaRightFromBracket className="h-4 w-4" /> Sign out
              </button>
              <p className="flex items-center justify-center gap-1 text-xs text-[#879286]">
                Need help with your account? <a href="mailto:hello@jfcm.org" className="font-bold text-[#2f6139] hover:underline">Contact an administrator <FaArrowUpRightFromSquare className="inline h-2.5 w-2.5" /></a>
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </PortalShell>
  )
}
