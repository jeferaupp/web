import Link from 'next/link'
import { ABOUT_CONTENT } from './content'

export const metadata = {
  title: ABOUT_CONTENT.title,
}

// Página pública e estática: não lê sessão nem redireciona.
export default function AboutPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h1 className="mb-6 text-2xl font-semibold text-gray-900 dark:text-gray-100">{ABOUT_CONTENT.title}</h1>
        <p className="mb-6 text-gray-700 dark:text-gray-300">{ABOUT_CONTENT.body}</p>
        <Link href={ABOUT_CONTENT.backHref} className="text-blue-700 underline dark:text-blue-400">
          {ABOUT_CONTENT.backLabel}
        </Link>
      </div>
    </main>
  )
}
