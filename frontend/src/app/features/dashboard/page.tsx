'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  FaArrowRight,
  FaArrowUpRightFromSquare,
  FaBars,
  FaBookOpen,
  FaCirclePlay,
  FaGraduationCap,
  FaLayerGroup,
  FaUserShield,
} from 'react-icons/fa6';

import SideNav from '../../../components/sidenav';
import SignOutDialog from '../../../components/sign-out-dialog';
import api from '../../../lib/api';
import { setCachedMember, useCachedMember } from '../../../lib/member-cache';

type Member = {
  full_name: string;
  email: string;
  role: string;
  profile_picture?: string | null;
};

type RawItem = {
  id?: string | number;
  name?: string;
  title?: string;
  description?: string;
  createdTime?: string;
  created_at?: string;
  uploadedAt?: string;
  webViewLink?: string;
  video_url?: string;
  youtubeLink?: string;
  url?: string;
};

type MaterialKind = 'Teaching' | 'JFCM Talk' | 'SOW 1' | 'SOW 2';

type Material = {
  id: string;
  kind: MaterialKind;
  title: string;
  createdTime?: string;
  webViewLink?: string;
  href: string;
};

type MaterialSource = {
  kind: MaterialKind;
  endpoints: string[];
  href: string;
  label: string;
};

type LibraryState = 'preview' | 'loading' | 'connected' | 'error';

const previewMember: Member = {
  full_name: 'JFCM Member',
  email: 'Preview mode',
  role: 'member',
};

const quickAccess = [
  {
    title: 'Teachings',
    detail: 'Search and open ministry teaching materials.',
    href: '/features/resource-library/teachings',
    icon: FaBookOpen,
    accent: 'bg-[#a87812]',
  },
  {
    title: 'JFCM Talks',
    detail: 'Watch coaching and mentoring videos.',
    href: '/features/resource-library/jfcmtalks',
    icon: FaCirclePlay,
    accent: 'bg-[#28776f]',
  },
  {
    title: 'SOW 1',
    detail: 'Start the foundational ministry lessons.',
    href: '/features/school-of-workers/sow1',
    icon: FaGraduationCap,
    accent: 'bg-[#7b5746]',
  },
  {
    title: 'SOW 2',
    detail: 'Continue with deeper worker preparation.',
    href: '/features/school-of-workers/sow2',
    icon: FaGraduationCap,
    accent: 'bg-[#596f96]',
  },
];

const materialSources: MaterialSource[] = [
  {
    kind: 'Teaching',
    endpoints: ['/gdrive/teaching/list-files'],
    href: '/features/resource-library/teachings',
    label: 'Teaching materials',
  },
  {
    kind: 'JFCM Talk',
    endpoints: ['/api/jfcm-talks/videos', '/api/v1/talks'],
    href: '/features/resource-library/jfcmtalks',
    label: 'JFCM Talks',
  },
  {
    kind: 'SOW 1',
    endpoints: ['/gdrive/sow1/list-files'],
    href: '/features/school-of-workers/sow1',
    label: 'SOW 1 files',
  },
  {
    kind: 'SOW 2',
    endpoints: ['/gdrive/sow2/list-files'],
    href: '/features/school-of-workers/sow2',
    label: 'SOW 2 files',
  },
];

function materialBadge(kind: MaterialKind) {
  if (kind === 'Teaching') return 'border-[#e3d5b5] bg-[#f6ecd0] text-[#8a6512]';
  if (kind === 'JFCM Talk') return 'border-[#bcd9d3] bg-[#e6f2ef] text-[#28776f]';
  if (kind === 'SOW 1') return 'border-[#e0cfc7] bg-[#f3ebe7] text-[#704836]';
  return 'border-[#d3dced] bg-[#e9eef7] text-[#3f5b82]';
}

function statusIconColor(kind: MaterialKind) {
  if (kind === 'Teaching') return 'text-[#a87812]';
  if (kind === 'JFCM Talk') return 'text-[#28776f]';
  if (kind === 'SOW 1') return 'text-[#704836]';
  return 'text-[#3f5b82]';
}

function toTime(value?: string) {
  if (!value) return 0;
  const normalized = value.includes(' ') && !value.includes('T') ? value.replace(' ', 'T') : value;
  const time = new Date(normalized).valueOf();
  return Number.isNaN(time) ? 0 : time;
}

function formatDate(value?: string) {
  const time = toTime(value);
  return time
    ? new Date(time).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'date unavailable';
}

async function loadSource(source: MaterialSource) {
  for (const endpoint of source.endpoints) {
    try {
      const response = await api.get<
        RawItem[] | { files?: RawItem[]; talks?: RawItem[]; videos?: RawItem[] }
      >(endpoint);
      const data = response.data;
      if (Array.isArray(data)) return data;
      return data.files ?? data.videos ?? data.talks ?? [];
    } catch {
      // Try the next endpoint for this source.
    }
  }
  return null;
}

export default function DashboardPage() {
  const cachedMember = useCachedMember();
  const [member, setMember] = useState<Member>(() => (cachedMember as Member) ?? previewMember);

  useEffect(() => {
    if (cachedMember) setMember(cachedMember as Member);
  }, [cachedMember]);
  const [isLoadingMember, setIsLoadingMember] = useState(false);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [counts, setCounts] = useState<Record<MaterialKind, number | null>>({
    Teaching: null,
    'JFCM Talk': null,
    'SOW 1': null,
    'SOW 2': null,
  });
  const [libraryState, setLibraryState] = useState<LibraryState>('preview');
  const [isNavOpen, setIsNavOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('token')) return;

    let active = true;

    async function loadMember() {
      setIsLoadingMember(true);
      try {
        const response = await api.get<Member>('/auth/me');
        if (active) {
          setCachedMember(response.data);
          setMember(response.data);
        }
      } catch {
        if (active) setMember(previewMember);
      } finally {
        if (active) setIsLoadingMember(false);
      }
    }

    async function loadLibrary() {
      setLibraryState('loading');
      const results = await Promise.all(materialSources.map((source) => loadSource(source)));
      if (!active) return;

      const nextCounts: Record<MaterialKind, number | null> = {
        Teaching: null,
        'JFCM Talk': null,
        'SOW 1': null,
        'SOW 2': null,
      };
      const nextMaterials: Material[] = [];

      results.forEach((items, index) => {
        if (!items) return;

        const source = materialSources[index];
        nextCounts[source.kind] = items.length;
        items.forEach((item, itemIndex) => {
          const titledDescription = item.description?.match(
            /Title:\s*(.*?)\s*\|\s*Category:/i
          )?.[1];
          nextMaterials.push({
            id: `${source.kind}-${item.id ?? itemIndex}`,
            kind: source.kind,
            title: item.title || titledDescription?.trim() || item.name || 'Untitled material',
            createdTime: item.createdTime ?? item.created_at ?? item.uploadedAt,
            webViewLink: item.webViewLink ?? item.video_url ?? item.youtubeLink ?? item.url,
            href: source.href,
          });
        });
      });

      setCounts(nextCounts);
      setMaterials(nextMaterials);
      setLibraryState(
        Object.values(nextCounts).some((count) => count !== null) ? 'connected' : 'error'
      );
    }

    void loadMember();
    void loadLibrary();

    return () => {
      active = false;
    };
  }, []);

  const recentMaterials = useMemo(
    () =>
      [...materials]
        .sort((first, second) => toTime(second.createdTime) - toTime(first.createdTime))
        .slice(0, 5),
    [materials]
  );

  const memberName = member.full_name.trim() || 'Member';
  const initials = memberName
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const roleLabel = member.role === 'member' ? 'JFCM Member' : member.role;
  const isPreview = member.email === 'Preview mode';
  const isAdmin = member.role.toLowerCase() === 'admin';
  const libraryLabel =
    libraryState === 'connected'
      ? 'Live data'
      : libraryState === 'loading'
        ? 'Checking...'
        : libraryState === 'error'
          ? 'Unavailable'
          : 'Preview only';

  return (
    <main className="min-h-screen bg-[#f3f5f0] text-[#17271a]">
      <SideNav
        member={member}
        activeItem="overview"
        isOpen={isNavOpen}
        onClose={() => setIsNavOpen(false)}
        onSignOut={() => setSignOutOpen(true)}
      />
      <SignOutDialog open={signOutOpen} onCancel={() => setSignOutOpen(false)} />

      <div className="min-h-screen lg:pl-[17.25rem]">
        <header className="flex h-16 items-center justify-between border-b border-[#d9dfd5] bg-[#fdfdf9] px-5 sm:px-8 lg:px-10">
          <button
            type="button"
            onClick={() => setIsNavOpen(true)}
            className="grid h-10 w-10 place-items-center text-[#27452c] lg:hidden"
            aria-label="Open navigation"
          >
            <FaBars className="h-5 w-5" aria-hidden="true" />
          </button>
          <div className="hidden items-center gap-2 text-sm font-semibold text-[#637162] lg:flex">
            <span className="h-2 w-2 bg-[#3d8b58]" /> Member portal
          </div>
          <Link
            href="/features/profile"
            className="ml-auto flex items-center gap-3 text-right transition-opacity hover:opacity-70"
            aria-label="Open My account"
          >
            <div className="hidden sm:block">
              <p className="text-sm font-bold text-[#233625]">
                {isLoadingMember ? 'Loading account...' : memberName}
              </p>
              <p className="text-xs text-[#778476]">{roleLabel}</p>
            </div>
            {member.profile_picture ? (
              <img
                src={member.profile_picture}
                alt=""
                className="h-9 w-9 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-9 w-9 place-items-center rounded-full bg-[#d9aa3b] text-xs font-black text-[#182818]">
                {initials}
              </span>
            )}
          </Link>
        </header>

        <div className="mx-auto max-w-[88rem] px-5 py-6 sm:px-8 lg:px-10 lg:py-8">
          <section className="relative min-h-64 overflow-hidden bg-[#132a19] text-white">
            <img
              src="/images/hero.jpg"
              alt="JFCM Taytay community gathering"
              className="absolute inset-0 h-full w-full object-cover opacity-30"
            />
            <div className="absolute inset-0 bg-[#112717]/70" />
            <div className="relative flex min-h-64 flex-col justify-between p-6 sm:p-8 lg:p-10">
              <div className="flex items-start justify-between gap-6">
                <p className="text-xs font-black tracking-[0.18em] text-[#f4c95d]">JFCM TAYTAY</p>
                <span className="border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white/90">
                  {isPreview ? 'PREVIEW ACCESS' : 'MEMBER ACCESS'}
                </span>
              </div>
              <div className="max-w-3xl">
                <h1 className="text-4xl font-black leading-tight sm:text-5xl">
                  Good to see you,
                  <br />
                  {memberName}.
                </h1>
                <p className="mt-4 max-w-xl text-base leading-7 text-white/75">
                  Jump straight into the resources and training prepared for you.
                </p>
              </div>
            </div>
          </section>

          <section className="pt-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-black tracking-[0.16em] text-[#73836f]">QUICK ACCESS</p>
                <h2 className="mt-2 text-2xl font-black text-[#17271a]">
                  Where do you want to go?
                </h2>
              </div>
              <p className="text-sm text-[#70806d]">
                Open a space directly instead of browsing the navigation.
              </p>
            </div>
            <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {quickAccess.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.title}
                    href={item.href}
                    className="group flex min-h-[13rem] flex-col border border-[#d4dbd1] bg-[#fdfdf9] p-6 transition-colors hover:border-[#769070] hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#286038]/30"
                  >
                    <span className={`grid h-11 w-11 place-items-center text-white ${item.accent}`}>
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-6 text-lg font-black text-[#1e3020]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-[#657363]">{item.detail}</p>
                    <span className="mt-auto inline-flex items-center gap-2 pt-6 text-sm font-bold text-[#245d34] transition-all group-hover:gap-3">
                      Open <FaArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="mt-10 grid gap-px border border-[#cfd7cb] bg-[#cfd7cb] lg:grid-cols-[1.35fr_0.65fr]">
            <div className="bg-[#fdfdf9] p-6 sm:p-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-black tracking-[0.16em] text-[#73836f]">
                    LATEST MATERIALS
                  </p>
                  <h2 className="mt-2 text-2xl font-black text-[#17271a]">
                    Recently added materials
                  </h2>
                  <p className="mt-1 text-sm text-[#70806d]">
                    Teachings, JFCM Talks, and School of Workers files in one place.
                  </p>
                </div>
                <Link
                  href="/features/resource-library"
                  className="inline-flex items-center gap-2 text-sm font-bold text-[#245d34] hover:underline"
                >
                  Browse library <FaArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>

              {libraryState === 'loading' && (
                <div className="mt-6 grid divide-y divide-[#dfe4dc] border border-[#dfe4dc]">
                  {[1, 2, 3, 4, 5].map((item) => (
                    <div key={item} className="h-20 animate-pulse bg-[#f6f8f4]" />
                  ))}
                </div>
              )}

              {libraryState === 'connected' && recentMaterials.length === 0 && (
                <div className="mt-6 grid min-h-[12rem] place-items-center border border-dashed border-[#bdc8b9] px-6 text-center">
                  <div>
                    <p className="font-black text-[#1e3020]">No materials yet</p>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#657363]">
                      Teachings, talks, and module files will appear here as soon as they are added.
                    </p>
                  </div>
                </div>
              )}

              {libraryState === 'connected' && recentMaterials.length > 0 && (
                <div className="mt-6 divide-y divide-[#dfe4dc] border-y border-[#dfe4dc]">
                  {recentMaterials.map((item) => {
                    const Icon =
                      item.kind === 'Teaching'
                        ? FaBookOpen
                        : item.kind === 'JFCM Talk'
                          ? FaCirclePlay
                          : FaGraduationCap;
                    return (
                      <article key={item.id} className="flex items-center gap-4 py-4">
                        <span
                          className={`grid h-10 w-10 shrink-0 place-items-center border ${materialBadge(item.kind)}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="truncate font-black text-[#203222]">{item.title}</h3>
                            <span
                              className={`border px-2 py-0.5 text-xs font-bold ${materialBadge(item.kind)}`}
                            >
                              {item.kind}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-[#70806d]">
                            Added {formatDate(item.createdTime)}
                          </p>
                        </div>
                        {item.webViewLink ? (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex h-10 shrink-0 items-center gap-2 border border-[#7e967d] px-3 text-sm font-bold text-[#245d34] transition-colors hover:bg-[#e8eee4]"
                          >
                            Open <FaArrowUpRightFromSquare className="h-3 w-3" aria-hidden="true" />
                          </a>
                        ) : (
                          <Link
                            href={item.href}
                            className="inline-flex h-10 shrink-0 items-center gap-2 border border-[#7e967d] px-3 text-sm font-bold text-[#245d34] transition-colors hover:bg-[#e8eee4]"
                          >
                            Open <FaArrowRight className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {(libraryState === 'preview' || libraryState === 'error') && (
                <div className="mt-6 grid min-h-[12rem] place-items-center border border-dashed border-[#bdc8b9] bg-[#f8faf6] px-6 text-center">
                  <div>
                    <p className="font-black text-[#1e3020]">
                      {libraryState === 'preview'
                        ? 'Sign in to see the latest materials'
                        : 'The libraries could not be reached'}
                    </p>
                    <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#657363]">
                      {libraryState === 'preview'
                        ? 'Live teachings, talks, and module files load once you sign in with a member account.'
                        : 'You can still open the Resource library and try again later.'}
                    </p>
                    <Link
                      href="/features/resource-library"
                      className="mt-5 inline-flex h-10 items-center gap-2 bg-[#1e512c] px-4 text-sm font-bold text-white transition-colors hover:bg-[#153d20]"
                    >
                      Browse resources <FaArrowRight className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <aside className="bg-[#e9efe5] p-6 sm:p-8">
              <p className="text-xs font-black tracking-[0.16em] text-[#657863]">PORTAL STATUS</p>
              <div className="mt-2 flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${libraryState === 'connected' ? 'bg-[#3d8b58]' : libraryState === 'error' ? 'bg-[#c87859]' : 'bg-[#d9aa3b]'}`}
                />
                <p
                  className={`text-xs font-bold ${libraryState === 'error' ? 'text-[#8c5642]' : libraryState === 'connected' ? 'text-[#2d6a3a]' : 'text-[#7a6730]'}`}
                >
                  {libraryLabel}
                </p>
              </div>
              <div className="mt-6 flex items-center gap-4">
                {member.profile_picture ? (
                  <img
                    src={member.profile_picture}
                    alt=""
                    className="h-12 w-12 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-[#d9aa3b] text-sm font-black text-[#182818]">
                    {initials}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="truncate font-black text-[#1e3020]">
                    {isLoadingMember ? 'Loading account...' : memberName}
                  </p>
                  <p className="mt-1 text-sm capitalize text-[#637162]">{roleLabel}</p>
                </div>
              </div>

              <dl className="mt-7 space-y-5 border-t border-[#c9d5c4] pt-5 text-sm">
                {materialSources.map((source) => {
                  const count = counts[source.kind];
                  const Icon =
                    source.kind === 'Teaching'
                      ? FaLayerGroup
                      : source.kind === 'JFCM Talk'
                        ? FaCirclePlay
                        : FaGraduationCap;
                  return (
                    <div key={source.kind} className="flex items-start justify-between gap-4">
                      <dt className="flex items-center gap-2 font-bold text-[#4c5f4b]">
                        <Icon
                          className={`h-4 w-4 ${statusIconColor(source.kind)}`}
                          aria-hidden="true"
                        />
                        {source.label}
                      </dt>
                      <dd className="text-right">
                        <p className="font-black text-[#1f3421]">{count ?? '—'}</p>
                        <p
                          className={`mt-1 text-xs font-bold ${count === null ? 'text-[#879286]' : 'text-[#2d6a3a]'}`}
                        >
                          {count === null ? 'Unavailable' : 'Ready to open'}
                        </p>
                      </dd>
                    </div>
                  );
                })}
                <div className="border-t border-[#c9d5c4] pt-4">
                  <dt className="text-xs font-bold tracking-[0.12em] text-[#70806d]">EMAIL</dt>
                  <dd className="mt-1 break-all font-semibold text-[#324b34]">{member.email}</dd>
                </div>
              </dl>
            </aside>
          </section>

          {isAdmin && (
            <Link
              href="/features/UserManagement"
              className="mt-8 flex gap-4 border border-[#d7c18c] bg-[#fff9e9] p-6 transition-colors hover:bg-[#fff3d6] sm:p-8"
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center bg-[#d9aa3b] text-[#1c281b]">
                <FaUserShield className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-xs font-black tracking-[0.16em] text-[#7a6730]">
                  ADMIN ACCESS
                </span>
                <span className="mt-1 block text-xl font-black text-[#352e18]">
                  Manage member accounts
                </span>
                <span className="mt-2 block max-w-2xl text-sm leading-6 text-[#665c3c]">
                  Add users, assign roles, and control account access from the User management
                  workspace.
                </span>
                <span className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[#6c5821]">
                  Open User management <FaArrowRight className="h-3 w-3" aria-hidden="true" />
                </span>
              </span>
            </Link>
          )}

          <footer className="border-t border-[#d9dfd5] pt-6 text-sm text-[#70806d]">
            JFCM Taytay Member Portal
          </footer>
        </div>
      </div>
    </main>
  );
}
