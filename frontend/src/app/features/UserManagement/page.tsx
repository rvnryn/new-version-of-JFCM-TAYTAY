'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  FaCheck,
  FaMagnifyingGlass,
  FaPlus,
  FaTrash,
  FaUserShield,
  FaUsers,
  FaXmark,
} from 'react-icons/fa6';

import ConfirmDialog from '../../../components/confirm-dialog';
import FieldError from '../../../components/field-error';
import PortalShell from '../../../components/portal-shell';
import { SideNavMember } from '../../../components/sidenav';
import api from '../../../lib/api';
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validateUsername,
} from '../../../lib/validation';

type ManagedUser = {
  id: number;
  full_name: string;
  username: string;
  email: string;
  role: 'admin' | 'user';
  is_active: boolean;
};

const previewMember: SideNavMember = {
  full_name: 'Admin Preview',
  email: 'Preview mode',
  role: 'admin',
};
const previewUsers: ManagedUser[] = [
  {
    id: 1,
    full_name: 'JFCM Member',
    username: 'jfcm.member',
    email: 'member@jfcm.taytay',
    role: 'user',
    is_active: true,
  },
  {
    id: 2,
    full_name: 'Ministry Admin',
    username: 'ministry.admin',
    email: 'admin@jfcm.taytay',
    role: 'admin',
    is_active: true,
  },
];

export default function UserManagementPage() {
  const [member, setMember] = useState<SideNavMember | null>(null);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isPreview, setIsPreview] = useState(true);
  const [isAllowed, setIsAllowed] = useState(true);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | 'active' | 'archived'>('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [pendingUser, setPendingUser] = useState<ManagedUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  async function loadUsers() {
    if (!localStorage.getItem('token')) {
      setMember(previewMember);
      setUsers(previewUsers);
      setIsPreview(true);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const profile = await api.get<SideNavMember>('/auth/me');
      if (profile.data.role.toLowerCase() !== 'admin') {
        setMember(profile.data);
        setIsAllowed(false);
        return;
      }
      const response = await api.get<ManagedUser[]>('/users/?limit=100');
      setMember(profile.data);
      setUsers(response.data);
      setIsPreview(false);
    } catch {
      setIsAllowed(false);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadUsers();
  }, []);

  const visibleUsers = useMemo(() => {
    const term = query.trim().toLowerCase();
    return users.filter((user) => {
      const matchesSearch =
        !term || `${user.full_name} ${user.username} ${user.email}`.toLowerCase().includes(term);
      const matchesStatus =
        status === 'all' || (status === 'active' ? user.is_active : !user.is_active);
      return matchesSearch && matchesStatus;
    });
  }, [query, status, users]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const password = String(data.get('password') ?? '');
    const confirmation = String(data.get('confirmation') ?? '');
    const newUser = {
      full_name: String(data.get('full_name') ?? '').trim(),
      username: String(data.get('username') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      password,
      role: String(data.get('role') ?? 'user'),
    };
    const errors = {
      full_name: validateFullName(newUser.full_name),
      username: validateUsername(newUser.username),
      email: validateEmail(newUser.email),
      password: validatePassword(password),
      confirmation: password === confirmation ? '' : 'The passwords do not match.',
      role: ['user', 'admin'].includes(newUser.role) ? '' : 'Choose a valid role.',
    };
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) return;

    setIsSaving(true);
    setFormError('');
    try {
      if (isPreview) {
        setUsers((current) => [
          ...current,
          { id: Date.now(), ...newUser, role: newUser.role as 'admin' | 'user', is_active: true },
        ]);
      } else {
        const response = await api.post<ManagedUser>('/users/', newUser);
        setUsers((current) => [...current, response.data]);
      }
      setIsCreateOpen(false);
    } catch {
      setFormError('We could not add this user. Check the details and try again.');
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleUser(user: ManagedUser) {
    if (isPreview) {
      setUsers((current) =>
        current.map((item) =>
          item.id === user.id ? { ...item, is_active: !item.is_active } : item
        )
      );
      return;
    }
    try {
      const response = await api.patch<ManagedUser>(
        `/users/${user.id}/${user.is_active ? 'archive' : 'restore'}`
      );
      setUsers((current) => current.map((item) => (item.id === user.id ? response.data : item)));
    } catch {
      setFormError('The user status could not be updated.');
    }
  }

  function requestDelete(user: ManagedUser) {
    setFormError('');
    setPendingUser(user);
  }

  async function confirmDelete() {
    if (!pendingUser || isDeleting) return;
    setIsDeleting(true);
    try {
      if (isPreview) {
        setUsers((current) => current.filter((item) => item.id !== pendingUser.id));
      } else {
        await api.delete(`/users/${pendingUser.id}`);
        setUsers((current) => current.filter((item) => item.id !== pendingUser.id));
      }
    } catch (error) {
      const detail = (error as { response?: { data?: { detail?: string } } }).response?.data?.detail;
      setFormError(detail || 'This user account could not be deleted.');
    } finally {
      setIsDeleting(false);
      setPendingUser(null);
    }
  }

  return (
    <PortalShell activeItem="admin-tools" workspaceLabel="User management" member={member}>
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        {!isAllowed ? (
          <section className="grid min-h-[32rem] place-items-center border border-dashed border-[#d6b99b] bg-[#fff9f1] px-6 text-center">
            <div>
              <span className="mx-auto grid h-12 w-12 place-items-center bg-[#b56b3f] text-white">
                <FaUserShield className="h-5 w-5" />
              </span>
              <h1 className="mt-5 text-2xl font-black text-[#3e2b20]">
                Administrator access required
              </h1>
              <p className="mt-3 max-w-md text-sm leading-6 text-[#775d4d]">
                Only ministry administrators can manage member accounts.
              </p>
            </div>
          </section>
        ) : (
          <>
            <section className="border-b border-[#cfd7cb] pb-8">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div>
                  <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">
                    ADMIN WORKSPACE
                  </p>
                  <h1 className="mt-2 text-4xl font-black text-[#17281a] sm:text-5xl">
                    User management
                  </h1>
                  <p className="mt-3 max-w-2xl text-base leading-7 text-[#5f6d5c]">
                    Manage member access, roles, and account availability.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setIsCreateOpen(true);
                  }}
                  className="inline-flex h-11 items-center justify-center gap-3 bg-[#1e512c] px-5 text-sm font-bold tracking-[0.1em] text-white"
                >
                  <FaPlus className="h-3.5 w-3.5" /> ADD USER
                </button>
              </div>
            </section>
            <section className="mt-6 grid gap-px border border-[#d6ded3] bg-[#d6ded3] sm:grid-cols-3">
              <div className="bg-[#fdfdf9] p-4">
                <p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">TOTAL USERS</p>
                <p className="mt-1 text-2xl font-black text-[#1f3421]">
                  {isLoading ? '—' : users.length}
                </p>
              </div>
              <div className="bg-[#fdfdf9] p-4">
                <p className="text-xs font-black tracking-[0.12em] text-[#7b896f]">ACTIVE</p>
                <p className="mt-1 text-2xl font-black text-[#1f3421]">
                  {isLoading ? '—' : users.filter((user) => user.is_active).length}
                </p>
              </div>
              <div className="bg-[#fff9e9] p-4">
                <p className="text-xs font-black tracking-[0.12em] text-[#7a6730]">
                  ADMINISTRATORS
                </p>
                <p className="mt-1 text-2xl font-black text-[#4f4320]">
                  {isLoading ? '—' : users.filter((user) => user.role === 'admin').length}
                </p>
              </div>
            </section>
            <section className="mt-6">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_11rem]">
                <label className="relative">
                  <span className="sr-only">Search users</span>
                  <FaMagnifyingGlass className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#738371]" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search name, username, or email"
                    className="h-12 w-full border border-[#cbd4c8] bg-white pl-11 pr-4 text-sm outline-none focus:border-[#2c6138] focus:ring-2 focus:ring-[#2c6138]/15"
                  />
                </label>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value as typeof status)}
                  className="h-12 border border-[#cbd4c8] bg-white px-3 text-sm font-bold text-[#304532] outline-none"
                >
                  <option value="all">All accounts</option>
                  <option value="active">Active only</option>
                  <option value="archived">Archived only</option>
                </select>
              </div>
            </section>
            {formError && !isCreateOpen && (
              <p className="mt-5 border border-[#d99a78] bg-[#fff4ed] px-4 py-3 text-sm text-[#843b25]">
                {formError}
              </p>
            )}
            <section className="mt-6 overflow-x-auto border border-[#d4dbd1] bg-[#fdfdf9]">
              <table className="min-w-[46rem] w-full text-left">
                <thead className="border-b border-[#dfe4dc] bg-[#f2f5f0] text-xs font-black tracking-[0.12em] text-[#71806e]">
                  <tr>
                    <th className="px-5 py-4">MEMBER</th>
                    <th className="px-5 py-4">ROLE</th>
                    <th className="px-5 py-4">STATUS</th>
                    <th className="px-5 py-4 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-12 text-center text-sm text-[#71806e]">
                        Loading member accounts...
                      </td>
                    </tr>
                  ) : (
                    visibleUsers.map((user) => {
                      const isSelf = member?.email?.toLowerCase() === user.email.toLowerCase();
                      return (
                      <tr key={user.id} className="border-b border-[#edf1eb] last:border-0">
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <span className="grid h-9 w-9 place-items-center rounded-full bg-[#e3eae0] text-xs font-black text-[#345136]">
                              {user.full_name
                                .split(/\s+/)
                                .map((part) => part[0])
                                .join('')
                                .slice(0, 2)
                                .toUpperCase()}
                            </span>
                            <div>
                              <p className="font-black text-[#253826]">{user.full_name}</p>
                              <p className="mt-0.5 text-sm text-[#71806e]">
                                @{user.username} · {user.email}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`border px-2 py-1 text-xs font-bold capitalize ${user.role === 'admin' ? 'border-[#d7c18c] bg-[#fff9e9] text-[#735e23]' : 'border-[#d9e2d6] bg-[#eef3ec] text-[#557052]'}`}
                          >
                            {user.role}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex items-center gap-2 text-sm font-bold ${user.is_active ? 'text-[#2d6a3a]' : 'text-[#8c5642]'}`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${user.is_active ? 'bg-[#3d8b58]' : 'bg-[#c87859]'}`}
                            />
                            {user.is_active ? 'Active' : 'Archived'}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {!isPreview && !isSelf && (
                              <button
                                type="button"
                                onClick={() => void toggleUser(user)}
                                className={`h-9 px-3 text-sm font-bold ${user.is_active ? 'text-[#8b4d39] hover:bg-[#fff0ea]' : 'text-[#245d34] hover:bg-[#edf4eb]'}`}
                              >
                                {user.is_active ? 'Archive' : 'Restore'}
                              </button>
                            )}
                            {!isPreview && !isSelf && (
                              <button
                                type="button"
                                onClick={() => requestDelete(user)}
                                aria-label={`Permanently delete ${user.full_name}`}
                                title="Permanently delete user"
                                className="grid h-9 w-9 place-items-center text-[#9b4b35] hover:bg-[#fff0ea]"
                              >
                                <FaTrash className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
              {!isLoading && visibleUsers.length === 0 && (
                <p className="px-5 py-12 text-center text-sm text-[#71806e]">
                  No user accounts match this view.
                </p>
              )}
            </section>
          </>
        )}
      </div>
      {isCreateOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-[#102114]/55 p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
        >
          <form onSubmit={createUser} noValidate className="w-full max-w-xl bg-[#fdfdf9] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#d9dfd5] px-6 py-5">
              <div>
                <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">NEW MEMBER</p>
                <h2 id="create-user-title" className="mt-1 text-xl font-black text-[#1e3020]">
                  Add user
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="grid h-9 w-9 place-items-center"
                aria-label="Close add user dialog"
              >
                <FaXmark className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-4 px-6 py-6 sm:grid-cols-2">
              <label className="text-sm font-bold text-[#304532]">
                Full name
                <input
                  name="full_name"
                  maxLength={120}
                  onChange={() => setFieldErrors((current) => ({ ...current, full_name: '' }))}
                  className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal"
                  required
                />
                <FieldError message={fieldErrors.full_name} />
              </label>
              <label className="text-sm font-bold text-[#304532]">
                Username
                <input
                  name="username"
                  maxLength={40}
                  onChange={() => setFieldErrors((current) => ({ ...current, username: '' }))}
                  className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal"
                  required
                />
                <FieldError message={fieldErrors.username} />
              </label>
              <label className="text-sm font-bold text-[#304532] sm:col-span-2">
                Email
                <input
                  name="email"
                  type="email"
                  maxLength={190}
                  onChange={() => setFieldErrors((current) => ({ ...current, email: '' }))}
                  className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal"
                  required
                />
                <FieldError message={fieldErrors.email} />
              </label>
              <label className="text-sm font-bold text-[#304532]">
                Password
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  maxLength={100}
                  onChange={() => setFieldErrors((current) => ({ ...current, password: '' }))}
                  className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal"
                  required
                />
                <FieldError message={fieldErrors.password} />
              </label>
              <label className="text-sm font-bold text-[#304532]">
                Confirm password
                <input
                  name="confirmation"
                  type="password"
                  minLength={8}
                  maxLength={100}
                  onChange={() => setFieldErrors((current) => ({ ...current, confirmation: '' }))}
                  className="mt-2 h-11 w-full border border-[#cbd4c8] px-3 font-normal"
                  required
                />
                <FieldError message={fieldErrors.confirmation} />
              </label>
              <label className="text-sm font-bold text-[#304532]">
                Role
                <select
                  name="role"
                  defaultValue="user"
                  className="mt-2 h-11 w-full border border-[#cbd4c8] bg-white px-3 font-normal"
                >
                  <option value="user">Member</option>
                  <option value="admin">Administrator</option>
                </select>
                <FieldError message={fieldErrors.role} />
              </label>
              {formError && (
                <p className="sm:col-span-2 border border-[#d99a78] bg-[#fff4ed] px-3 py-2 text-sm text-[#843b25]">
                  {formError}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-3 border-t border-[#d9dfd5] px-6 py-5">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="h-10 px-4 text-sm font-bold text-[#536451]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-10 items-center gap-2 bg-[#1e512c] px-4 text-sm font-bold text-white disabled:bg-[#7b927d]"
              >
                <FaCheck className="h-3.5 w-3.5" />
                {isSaving ? 'Adding...' : 'Add user'}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(pendingUser)}
        title="Permanently delete user"
        message={pendingUser
          ? `Delete ${pendingUser.full_name} (${pendingUser.email})? This removes the account permanently and cannot be undone.`
          : ''}
        confirmLabel="DELETE USER"
        tone="danger"
        busy={isDeleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingUser(null)}
      />
    </PortalShell>
  );
}
