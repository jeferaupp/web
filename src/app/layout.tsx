import type { ReactNode } from 'react'
import './globals.css'
import { themeInitScript } from '../lib/theme'
import { ThemeToggle } from './theme-toggle'

export const metadata = {
  title: 'Web',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        {/* Aplica o tema antes da pintura; a classe dark no html difere do servidor. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-gray-100 text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100">
        {children}
        <ThemeToggle />
      </body>
    </html>
  )
}
