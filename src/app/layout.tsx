import type { ReactNode } from 'react'
import './globals.css'

export const metadata = {
  title: 'Web',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-gray-100 text-gray-900 antialiased">{children}</body>
    </html>
  )
}
