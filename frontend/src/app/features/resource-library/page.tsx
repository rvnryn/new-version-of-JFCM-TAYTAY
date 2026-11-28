import Link from 'next/link';
import { FaArrowRight, FaBookOpen, FaCirclePlay, FaFolderOpen } from 'react-icons/fa6';

import PortalShell from '../../../components/portal-shell';

const collections = [
  {
    title: 'Teachings',
    href: '/features/resource-library/teachings',
    detail: 'Preaching and teaching materials for ministry gatherings and small groups.',
    icon: FaBookOpen,
    accent: 'bg-[#d9aa3b]',
  },
  {
    title: 'JFCM Talks',
    href: '/features/resource-library/jfcmtalks',
    detail: 'Coaching and mentoring videos for shared reflection and growth.',
    icon: FaCirclePlay,
    accent: 'bg-[#28776f]',
  },
];

export default function ResourceLibraryPage() {
  return (
    <PortalShell activeItem="resource-library" workspaceLabel="Resource library">
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">MEMBER RESOURCES</p>
        <div className="mt-3 flex flex-col justify-between gap-5 border-b border-[#cfd7cb] pb-8 lg:flex-row lg:items-end">
          <div>
            <h1 className="text-4xl font-black text-[#17281a] sm:text-5xl">Resource library</h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5f6d5c]">
              Find the materials that support your preaching, mentoring, and ministry preparation.
            </p>
          </div>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {collections.map((collection) => {
            const Icon = collection.icon;
            return (
              <Link
                key={collection.title}
                href={collection.href}
                className="min-h-64 border border-[#d4dbd1] bg-[#fdfdf9] p-6"
              >
                <span
                  className={`grid h-11 w-11 place-items-center text-white ${collection.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <h2 className="mt-8 text-xl font-black text-[#1e3020]">{collection.title}</h2>
                <p className="mt-3 text-sm leading-6 text-[#657363]">{collection.detail}</p>
                <span className="mt-8 inline-flex items-center gap-2 text-sm font-bold text-[#245d34]">
                  Open collection <FaArrowRight className="h-3 w-3" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </PortalShell>
  );
}
