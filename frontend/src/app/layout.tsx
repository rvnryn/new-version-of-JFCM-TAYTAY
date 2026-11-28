import type { Metadata } from 'next'
import { ReactNode } from 'react'
import "../styles/globals.css"

export const metadata: Metadata = {
  title: 'JFCM Taytay - Jesus First Christian Ministries',
  description: 'Teachings, JFCM Talks, School of Workers, and Community',
  metadataBase: new URL('http://localhost:3000'),
  openGraph: {
    title: 'JFCM Taytay',
    description: 'Teachings, JFCM Talks, School of Workers, and Community',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-white text-darkText">
        <main className="min-h-screen">
          {children}
        </main>
      </body>
    </html>
  )
}