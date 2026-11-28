'use client';

import Link from 'next/link';
import { IconType } from 'react-icons';
import {
  FaBookOpen,
  FaFolderOpen,
  FaGraduationCap,
  FaHouse,
  FaRightFromBracket,
  FaUserGear,
  FaUsers,
  FaXmark,
} from 'react-icons/fa6';

export type SideNavMember = {
  full_name: string;
  email: string;
  role: string;
  profile_picture?: string | null;
};

export const portalRoutes: Record<string, string> = {
  overview: '/features/dashboard',
  'resource-library': '/features/resource-library',
  'school-of-workers': '/features/school-of-workers',
  'admin-tools': '/features/UserManagement',
  account: '/features/profile',
};

type NavigationItem = {
  id: string;
  label: string;
  icon: IconType;
  adminOnly?: boolean;
};

const navigationItems: NavigationItem[] = [
  { id: 'overview', label: 'Overview', icon: FaHouse },
  { id: 'resource-library', label: 'Resource library', icon: FaBookOpen },
  { id: 'school-of-workers', label: 'School of Workers', icon: FaGraduationCap },
  { id: 'admin-tools', label: 'User management', icon: FaUsers, adminOnly: true },
];

type SideNavProps = {
  member?: SideNavMember | null;
  activeItem?: string;
  isOpen: boolean;
  onClose: () => void;
  onSignOut: () => void;
};

export default function SideNav({
  member,
  activeItem = 'overview',
  isOpen,
  onClose,
  onSignOut,
}: SideNavProps) {
  const initials =
    member?.full_name
      ?.split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ?? 'JF';
  const isAdmin = member?.role?.toLowerCase() === 'admin';

  return (
    <>
      {isOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-[#102114]/45 lg:hidden"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[17.25rem] flex-col bg-[#152c1a] px-5 py-6 text-white shadow-2xl transition-transform duration-200 lg:translate-x-0 lg:shadow-none ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Member portal navigation"
      >
        <div className="flex items-center justify-between border-b border-white/15 pb-6">
          <Link href="/features/dashboard" className="flex items-center gap-3" aria-label="JFCM portal dashboard">
            <span className="grid h-10 w-10 place-items-center border border-[#e1b847]/50 bg-white/10 text-[#f4c95d]">
              <img src="/images/logo_white.png" alt="JFCM Taytay" className="h-6 w-auto sm:h-7" />
            </span>
            <span className="text-sm font-black tracking-[0.14em]">JFCM TAYTAY</span>
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 place-items-center text-white/70 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <FaXmark className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <Link
          href={portalRoutes.account}
          onClick={onClose}
          className="my-6 flex items-center gap-3 border-l-2 border-[#d9aa3b] pl-3 transition-opacity hover:opacity-80"
          aria-label="Open My account"
        >
          {member?.profile_picture ? (
            <img
              src={member.profile_picture}
              alt=""
              className="h-10 w-10 rounded-full object-cover"
            />
          ) : (
            <span className="grid h-10 w-10 place-items-center rounded-full bg-[#d9aa3b] text-sm font-black text-[#182818]">
              {initials}
            </span>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">
              {member?.full_name ?? 'Loading account...'}
            </p>
            <p className="mt-0.5 text-xs capitalize text-white/60">{member?.role ?? 'Member'}</p>
          </div>
        </Link>

        <nav className="space-y-1" aria-label="Workspace navigation">
          <p className="mb-3 px-3 text-[0.65rem] font-bold tracking-[0.16em] text-white/45">
            WORKSPACE
          </p>
          {navigationItems.map((item) => {
            if (item.adminOnly && !isAdmin) return null;
            const Icon = item.icon;
            const isActive = activeItem === item.id;
            const itemClassName = `relative flex h-11 w-full items-center gap-3 px-3 text-left text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#f4c95d]/60 ${isActive ? 'bg-white/10 font-bold text-white' : 'font-medium text-white/70 hover:bg-white/10 hover:text-white'}`;

            return (
              <Link
                key={item.id}
                href={portalRoutes[item.id]}
                onClick={onClose}
                className={itemClassName}
                aria-current={isActive ? 'page' : undefined}
              >
                {isActive && <span className="absolute inset-y-0 left-0 w-0.5 bg-[#f4c95d]" />}
                <Icon
                  className={`h-4 w-4 ${isActive ? 'text-[#f4c95d]' : ''}`}
                  aria-hidden="true"
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-white/15 pt-5">
          <Link
            href={portalRoutes.account}
            onClick={onClose}
            className={`mb-1 flex h-11 w-full items-center gap-3 px-3 text-left text-sm transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#f4c95d]/60 ${activeItem === 'account' ? 'bg-white/10 font-bold text-white' : 'font-medium text-white/70'}`}
            aria-current={activeItem === 'account' ? 'page' : undefined}
          >
            <FaUserGear className="h-4 w-4" aria-hidden="true" />
            My account
          </Link>
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium text-[#f0b29d] transition-colors hover:bg-[#9b3e2d]/35 hover:text-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#f0b29d]/60"
          >
            <FaRightFromBracket className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
