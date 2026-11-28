import Link from 'next/link'
import { FaBookOpen, FaGraduationCap } from 'react-icons/fa6'

import PortalShell from '../../../components/portal-shell'

const modules = [
  { title: 'School of Workers 1', detail: 'Foundational lessons for believers growing into active ministry.', href: '/features/school-of-workers/sow1', icon: FaBookOpen, accent: 'bg-[#7b5746]' },
  { title: 'School of Workers 2', detail: 'Continuing lessons for workers who are ready for deeper preparation.', href: '/features/school-of-workers/sow2', icon: FaGraduationCap, accent: 'bg-[#596f96]' },
]

export default function SchoolOfWorkersPage() {
  return (
    <PortalShell activeItem="school-of-workers" workspaceLabel="School of Workers">
      <div className="mx-auto max-w-[90rem] px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
        <p className="text-xs font-black tracking-[0.16em] text-[#7b896f]">TRAINING PATHWAY</p>
        <div className="mt-3 border-b border-[#cfd7cb] pb-8"><h1 className="text-4xl font-black text-[#17281a] sm:text-5xl">School of Workers</h1><p className="mt-3 max-w-2xl text-base leading-7 text-[#5f6d5c]">A focused space for learning the foundations of ministry and growing as a worker.</p></div>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {modules.map((module, index) => { const Icon = module.icon; return <Link key={module.title} href={module.href} className="group border border-[#d4dbd1] bg-[#fdfdf9] p-6 transition-colors hover:border-[#769070] hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#286038]/30 sm:p-8"><div className="flex items-start justify-between gap-4"><span className={`grid h-12 w-12 place-items-center text-white ${module.accent}`}><Icon className="h-5 w-5" /></span><span className="text-sm font-black text-[#81907e]">0{index + 1}</span></div><h2 className="mt-10 text-2xl font-black text-[#1e3020]">{module.title}</h2><p className="mt-3 max-w-md text-sm leading-6 text-[#657363]">{module.detail}</p><p className="mt-8 border-t border-[#e0e5dc] pt-4 text-sm font-bold text-[#355039]">Open module materials</p></Link> })}
        </div>
      </div>
    </PortalShell>
  )
}
